<?php
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../config/filtros.php';

const MESES_ABR = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const ORDEM_DOW = [2 => 'seg', 3 => 'ter', 4 => 'qua', 5 => 'qui', 6 => 'sex', 7 => 'sáb', 1 => 'dom'];

$nomes = [];
foreach (consultar($conn, 'SELECT subsistema_id, nome FROM dim_subsistema') as $r) {
    $nomes[$r['subsistema_id']] = $r['nome'];
}

$marcas = implode(',', array_fill(0, count($f['sub']), '?'));
$tSub   = str_repeat('s', count($f['sub']));
$params = array_merge($f['sub'], [$f['ini'], $f['fim']]);

// 1) meses completos: carga média (MW) por ano, mês e subsistema
$res = consultar($conn,
    "SELECT v.ano, v.mes, v.subsistema_id, v.carga_media_mw
     FROM vw_carga_mensal v
     WHERE v.dias = DAY(LAST_DAY(MAKEDATE(v.ano, 1) + INTERVAL (v.mes - 1) MONTH))
       AND v.subsistema_id IN ($marcas) AND v.ano BETWEEN ? AND ?
     ORDER BY v.ano, v.mes",
    $tSub . 'ii', $params);

$porSub = [];
$total  = [];
$anos   = [];
foreach ($res as $r) {
    $a = (int)$r['ano'];
    $m = (int)$r['mes'];
    $c = (float)$r['carga_media_mw'];
    $porSub[$r['subsistema_id']][$a][$m] = $c;
    $total[$a][$m] = ($total[$a][$m] ?? 0) + $c;
    $anos[$a] = true;
}

// índice de cada mês (100 = média do ano), médio entre os anos completos
function perfil(array $porAno): ?array {
    $soma = array_fill(1, 12, 0.0);
    $n = 0;
    foreach ($porAno as $meses) {
        if (count($meses) !== 12) { continue; }
        $media = array_sum($meses) / 12;
        foreach ($meses as $m => $c) { $soma[$m] += $c / $media * 100; }
        $n++;
    }
    if (!$n) { return null; }
    return array_map(fn($s) => round($s / $n, 1), array_values($soma));
}

$mensal = [];
foreach ($f['sub'] as $s) {
    if (!isset($porSub[$s])) { continue; }
    $p = perfil($porSub[$s]);
    if ($p) { $mensal[] = ['name' => $nomes[$s], 'data' => $p]; }
}
$sistema = perfil($total);

// 2) dia da semana: cada dia dividido pela média do seu mês, depois média por dia da semana
$res2 = consultar($conn,
    "SELECT DAYOFWEEK(d.data) AS dow, d.subsistema_id,
            AVG(d.carga_mwmed / m.carga_media_mw) AS indice
     FROM fato_carga_diaria d
     JOIN vw_carga_mensal m
       ON m.subsistema_id = d.subsistema_id AND m.ano = YEAR(d.data) AND m.mes = MONTH(d.data)
     WHERE d.subsistema_id IN ($marcas) AND YEAR(d.data) BETWEEN ? AND ?
       AND m.dias = DAY(LAST_DAY(MAKEDATE(m.ano, 1) + INTERVAL (m.mes - 1) MONTH))
     GROUP BY dow, d.subsistema_id",
    $tSub . 'ii', $params);

$sem = [];
foreach ($res2 as $r) {
    $sem[$r['subsistema_id']][(int)$r['dow']] = (float)$r['indice'] * 100;
}
$semana = [];
foreach ($f['sub'] as $s) {
    if (!isset($sem[$s])) { continue; }
    $dados = [];
    foreach (array_keys(ORDEM_DOW) as $dow) {
        $dados[] = isset($sem[$s][$dow]) ? round($sem[$s][$dow], 1) : null;
    }
    $semana[] = ['name' => $nomes[$s], 'data' => $dados];
}

// 3) mapa de calor: carga média do sistema (GW) por ano e mês
$anos = array_keys($anos);
sort($anos);
$calor = [];
foreach ($anos as $a) {
    $linha = [];
    for ($m = 1; $m <= 12; $m++) {
        $linha[] = isset($total[$a][$m]) ? round($total[$a][$m] / 1000, 1) : null;
    }
    $calor[] = ['name' => (string)$a, 'data' => $linha];
}

$completos = 0;
foreach ($total as $meses) { if (count($meses) === 12) { $completos++; } }

echo json_encode([
    'meses'        => MESES_ABR,
    'anos_perfil'  => $completos,
    'sistema'      => $sistema,
    'mensal'       => $mensal,
    'semana'       => ['dias' => array_values(ORDEM_DOW), 'series' => $semana],
    'calor'        => $calor,
], JSON_UNESCAPED_UNICODE);
$conn->close();