<?php
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../config/filtros.php';

$nomes = ['TOTAL' => 'Total do sistema'];
foreach (consultar($conn, 'SELECT subsistema_id, nome FROM dim_subsistema') as $r) {
    $nomes[$r['subsistema_id']] = $r['nome'];
}

// o total só aparece quando os quatro subsistemas estão marcados
$ids = $f['sub'];
if (count($ids) === 4) { $ids[] = 'TOTAL'; }
$marcas = implode(',', array_fill(0, count($ids), '?'));
$tIds   = str_repeat('s', count($ids));

// métricas do teste
$metricas = [];
$treino = null;
$gerado = null;
foreach (consultar($conn, "SELECT * FROM previsao_metricas WHERE subsistema_id IN ($marcas)", $tIds, $ids) as $r) {
    $metricas[$r['subsistema_id']] = [
        'id'            => $r['subsistema_id'],
        'nome'          => $nomes[$r['subsistema_id']] ?? $r['subsistema_id'],
        'metodo'        => $r['metodo'],
        'janelas'       => (int)$r['janelas'],
        'cobertura'     => $r['cobertura'] === null ? null : (float)$r['cobertura'],
        'mape_modelo'   => (float)$r['mape_modelo'],
        'mape_baseline' => (float)$r['mape_baseline'],
        'mae_modelo'    => (float)$r['mae_modelo_gwh'],
        'mae_baseline'  => (float)$r['mae_baseline_gwh'],
    ];
    $treino = ['inicio' => $r['treino_inicio'], 'fim' => $r['treino_fim']];
    $gerado = $r['gerado_em'];
}
if (!$metricas) {
    echo json_encode(['vazio' => true]);
    exit;
}

// eixo de meses: do início do treino até 12 meses depois do fim
$ini = new DateTime(substr($treino['inicio'], 0, 7) . '-01');
$fim = (new DateTime(substr($treino['fim'], 0, 7) . '-01'))->modify('+12 months');
$meses = [];
for ($d = clone $ini; $d <= $fim; $d->modify('+1 month')) {
    $meses[] = $d->format('Y-m');
}
$pos = array_flip($meses);
$n = count($meses);

$ordem = ['TOTAL', 'N', 'NE', 'S', 'SE'];
$series = [];
foreach ($ordem as $id) {
    if (!in_array($id, $ids, true)) { continue; }
    $vazio = array_fill(0, $n, null);
    $series[$id] = ['id' => $id, 'nome' => $nomes[$id], 'real' => $vazio, 'teste' => $vazio,
                    'futuro' => $vazio, 'inf' => $vazio, 'sup' => $vazio];
}

// previsões gravadas pelo Python
$linhas = [];
$sql = "SELECT subsistema_id, mes_ref, tipo, previsto_gwh, inf80_gwh, sup80_gwh, baseline_gwh, real_gwh
        FROM previsao_mensal WHERE subsistema_id IN ($marcas) ORDER BY subsistema_id, mes_ref";
foreach (consultar($conn, $sql, $tIds, $ids) as $r) {
    $mes = substr($r['mes_ref'], 0, 7);
    $i = $pos[$mes] ?? null;
    $id = $r['subsistema_id'];
    if ($i === null || !isset($series[$id])) { continue; }
    $prev = (float)$r['previsto_gwh'];
    $inf  = (float)$r['inf80_gwh'];
    $sup  = (float)$r['sup80_gwh'];
    if ($r['tipo'] === 'teste') {
        $series[$id]['teste'][$i] = $prev;
    } else {
        $series[$id]['futuro'][$i] = $prev;
        $series[$id]['inf'][$i]    = $inf;
        $series[$id]['sup'][$i]    = $sup;
    }
    $linhas[] = [
        'regiao'   => $nomes[$id], 'mes' => $mes, 'tipo' => $r['tipo'],
        'previsto' => $prev, 'inf80' => $inf, 'sup80' => $sup,
        'baseline' => $r['baseline_gwh'] === null ? null : (float)$r['baseline_gwh'],
        'real'     => $r['real_gwh'] === null ? null : (float)$r['real_gwh'],
    ];
}

// histórico real (meses completos desde o início do treino)
$nIni = (int)substr($treino['inicio'], 0, 4) * 12 + (int)substr($treino['inicio'], 5, 2);
$hist = consultar($conn,
    "SELECT ano, mes, subsistema_id, energia_mwh FROM vw_carga_mensal
     WHERE dias = DAY(LAST_DAY(MAKEDATE(ano, 1) + INTERVAL (mes - 1) MONTH))
       AND ano * 12 + mes >= ?",
    'i', [$nIni]);
$soma = [];
$cont = [];
foreach ($hist as $r) {
    $i = $pos[sprintf('%04d-%02d', $r['ano'], $r['mes'])] ?? null;
    if ($i === null) { continue; }
    $gwh = (float)$r['energia_mwh'] / 1000;
    if (isset($series[$r['subsistema_id']])) {
        $series[$r['subsistema_id']]['real'][$i] = round($gwh, 1);
    }
    $soma[$i] = ($soma[$i] ?? 0) + $gwh;
    $cont[$i] = ($cont[$i] ?? 0) + 1;
}
if (isset($series['TOTAL'])) {
    foreach ($soma as $i => $v) {
        if ($cont[$i] === 4) { $series['TOTAL']['real'][$i] = round($v, 1); }
    }
}

// resumo: próximos 12 meses x últimos 12 meses reais
$alvo = isset($series['TOTAL']) ? ['TOTAL'] : array_keys($series);
$prox = 0.0;
$ult  = 0.0;
foreach ($alvo as $id) {
    for ($i = $n - 12; $i < $n; $i++)      { $prox += $series[$id]['futuro'][$i] ?? 0; }
    for ($i = $n - 24; $i < $n - 12; $i++) { $ult  += $series[$id]['real'][$i] ?? 0; }
}

echo json_encode([
    'meses'     => $meses,
    'series'    => array_values($series),
    'metricas'  => array_values(array_filter(array_map(function ($id) use ($metricas) {
                        return $metricas[$id] ?? null;
                   }, $ordem))),
    'resumo'    => [
        'de'       => $meses[$n - 12],
        'ate'      => $meses[$n - 1],
        'prox_twh' => round($prox / 1000, 1),
        'ult_twh'  => round($ult / 1000, 1),
        'var_pct'  => $ult ? round(($prox / $ult - 1) * 100, 1) : null,
    ],
    'treino'    => $treino,
    'gerado_em' => $gerado,
    'linhas'    => $linhas,
], JSON_UNESCAPED_UNICODE);
$conn->close();