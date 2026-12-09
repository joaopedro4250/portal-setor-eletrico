<?php
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../config/filtros.php';

const MESES_EXT = ['janeiro','fevereiro','março','abril','maio','junho',
                   'julho','agosto','setembro','outubro','novembro','dezembro'];
const MESES_ABR = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];

// tudo que vem da URL é validado antes de entrar na consulta
$reg = $_GET['reg'] ?? '';
$reg = in_array($reg, SUBSISTEMAS, true) ? $reg : null;
$ano = (int)($_GET['ano'] ?? 0);
$mes = (int)($_GET['mes'] ?? 0);
if ($ano < 2000 || $ano > 2100) { $ano = 0; }
if ($mes < 1 || $mes > 12 || !$ano) { $mes = 0; }

$subs   = $reg ? [$reg] : $f['sub'];
$marcas = implode(',', array_fill(0, count($subs), '?'));
$tSub   = str_repeat('s', count($subs));

$nomes = [];
foreach (consultar($conn, 'SELECT subsistema_id, nome FROM dim_subsistema') as $r) {
    $nomes[$r['subsistema_id']] = $r['nome'];
}
$escopo = $reg ? $nomes[$reg]
        : (count($subs) === 4 ? 'todas as regiões'
        : implode(', ', array_map(fn($s) => $nomes[$s], $subs)));

$arquivo = 'carga_' . ($reg ? strtolower($reg) : 'regioes')
         . ($ano ? "_$ano" : '') . ($mes ? sprintf('-%02d', $mes) : '');

$linhas = [];

if ($ano && $mes && $reg) {
    // dias de um mês, de uma região
    $ini = sprintf('%04d-%02d-01', $ano, $mes);
    $fim = date('Y-m-d', strtotime($ini . ' +1 month'));
    $res = consultar($conn,
        "SELECT data, carga_mwmed, energia_mwh FROM fato_carga_diaria
         WHERE subsistema_id = ? AND data >= ? AND data < ? ORDER BY data",
        'sss', [$reg, $ini, $fim]);
    foreach ($res as $r) {
        $linhas[] = ['data' => $r['data'],
                     'carga' => round((float)$r['carga_mwmed'], 1),
                     'energia' => round((float)$r['energia_mwh'], 1)];
    }
    $colunas = [
        ['k' => 'data',    'rot' => 'Data',              'tipo' => 'data'],
        ['k' => 'carga',   'rot' => 'Carga média (MW)',  'tipo' => 'num1'],
        ['k' => 'energia', 'rot' => 'Energia (MWh)',     'tipo' => 'num0'],
    ];
    $titulo = ucfirst(MESES_EXT[$mes - 1]) . " de $ano · " . $nomes[$reg];

} elseif ($ano && $mes) {
    // um mês, uma linha por região, com variação contra o mesmo mês do ano anterior
    $res = consultar($conn,
        "SELECT a.subsistema_id, a.energia_mwh, a.carga_media_mw, a.dias,
                p.carga_media_mw AS carga_ant
         FROM vw_carga_mensal a
         LEFT JOIN vw_carga_mensal p
                ON p.subsistema_id = a.subsistema_id AND p.ano = a.ano - 1 AND p.mes = a.mes
         WHERE a.ano = ? AND a.mes = ? AND a.subsistema_id IN ($marcas)
         ORDER BY a.subsistema_id",
        'ii' . $tSub, array_merge([$ano, $mes], $subs));
    foreach ($res as $r) {
        $atual = (float)$r['carga_media_mw'];
        $ant   = $r['carga_ant'] === null ? 0 : (float)$r['carga_ant'];
        $linhas[] = [
            'regiao'  => $nomes[$r['subsistema_id']],
            'energia' => round((float)$r['energia_mwh'] / 1000, 1),
            'carga'   => round($atual, 0),
            'dias'    => (int)$r['dias'],
            'var'     => $ant ? round(($atual / $ant - 1) * 100, 1) : null,
        ];
    }
    $colunas = [
        ['k' => 'regiao',  'rot' => 'Região',                                 'tipo' => 'txt'],
        ['k' => 'energia', 'rot' => 'Energia (GWh)',                          'tipo' => 'num1'],
        ['k' => 'carga',   'rot' => 'Carga média (MW)',                       'tipo' => 'num0'],
        ['k' => 'dias',    'rot' => 'Dias com dados',                         'tipo' => 'num0'],
        ['k' => 'var',     'rot' => 'Carga vs mesmo mês do ano anterior',     'tipo' => 'pct'],
    ];
    $titulo = ucfirst(MESES_EXT[$mes - 1]) . " de $ano · " . $escopo;

} else {
    // ano inteiro, ou série mensal da região dentro do filtro de anos
    if ($ano) {
        $sql = "SELECT v.ano, v.mes, v.subsistema_id, v.energia_mwh, v.carga_media_mw, v.dias
                FROM vw_carga_mensal v
                WHERE v.ano = ? AND v.subsistema_id IN ($marcas)
                ORDER BY v.mes, v.subsistema_id";
        $res = consultar($conn, $sql, 'i' . $tSub, array_merge([$ano], $subs));
        $titulo = "Ano $ano · " . $escopo;
    } else {
        $sql = "SELECT v.ano, v.mes, v.subsistema_id, v.energia_mwh, v.carga_media_mw, v.dias
                FROM vw_carga_mensal v
                WHERE v.subsistema_id IN ($marcas) AND v.ano BETWEEN ? AND ?
                ORDER BY v.ano, v.mes, v.subsistema_id";
        $res = consultar($conn, $sql, $tSub . 'ii', array_merge($subs, [$f['ini'], $f['fim']]));
        $titulo = $escopo . " · {$f['ini']} a {$f['fim']}";
    }
    foreach ($res as $r) {
        $linhas[] = [
            'periodo' => MESES_ABR[$r['mes'] - 1] . '/' . $r['ano'],
            'regiao'  => $nomes[$r['subsistema_id']],
            'energia' => round((float)$r['energia_mwh'] / 1000, 1),
            'carga'   => round((float)$r['carga_media_mw'], 0),
            'dias'    => (int)$r['dias'],
        ];
    }
    $colunas = [
        ['k' => 'periodo', 'rot' => 'Período',           'tipo' => 'txt'],
        ['k' => 'regiao',  'rot' => 'Região',            'tipo' => 'txt'],
        ['k' => 'energia', 'rot' => 'Energia (GWh)',     'tipo' => 'num1'],
        ['k' => 'carga',   'rot' => 'Carga média (MW)',  'tipo' => 'num0'],
        ['k' => 'dias',    'rot' => 'Dias com dados',    'tipo' => 'num0'],
    ];
}

echo json_encode([
    'titulo'  => $titulo,
    'colunas' => $colunas,
    'linhas'  => $linhas,
    'arquivo' => $arquivo,
], JSON_UNESCAPED_UNICODE);
$conn->close();