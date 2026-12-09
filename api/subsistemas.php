
<?php
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../config/filtros.php';

$marcas = implode(',', array_fill(0, count($f['sub']), '?'));
$tSub   = str_repeat('s', count($f['sub']));

// últimos 12 meses completos x 12 anteriores, por subsistema (ignora o filtro de anos)
$sql = "WITH completos AS (
            SELECT subsistema_id, ano*12 + mes AS n, energia_mwh
            FROM vw_carga_mensal
            WHERE dias = DAY(LAST_DAY(MAKEDATE(ano, 1) + INTERVAL (mes - 1) MONTH))
              AND subsistema_id IN ($marcas)
        ), ref AS (SELECT MAX(n) AS n_max FROM completos)
        SELECT d.subsistema_id, d.nome, MAX(r.n_max) AS n_max,
               SUM(CASE WHEN c.n > r.n_max - 12 THEN c.energia_mwh END) AS atual,
               SUM(CASE WHEN c.n <= r.n_max - 12 AND c.n > r.n_max - 24
                        THEN c.energia_mwh END) AS anterior
        FROM completos c
        CROSS JOIN ref r
        JOIN dim_subsistema d ON d.subsistema_id = c.subsistema_id
        GROUP BY d.subsistema_id, d.nome
        ORDER BY d.subsistema_id";
$res = consultar($conn, $sql, $tSub, $f['sub']);

$linhas = [];
$total = 0;
$n_max = 0;
while ($r = $res->fetch_assoc()) {
    $linhas[] = $r;
    $total += $r['atual'];
    $n_max = (int)$r['n_max'];
}

$resumo = array_map(function ($r) use ($total) {
    return [
        'nome'          => $r['nome'],
        'atual_twh'     => round($r['atual'] / 1e6, 1),
        'variacao_pct'  => $r['anterior'] ? round(($r['atual'] / $r['anterior'] - 1) * 100, 1) : null,
        'participacao'  => $total ? round($r['atual'] / $total * 100, 1) : null
    ];
}, $linhas);

$ano_ref = intdiv($n_max - 1, 12);
$mes_ref = $n_max - $ano_ref * 12;

// energia anual, só anos completos (12 meses completos), respeitando o filtro de anos
$sql2 = "SELECT v.ano, d.nome, SUM(v.energia_mwh) AS energia_mwh
         FROM vw_carga_mensal v
         JOIN dim_subsistema d ON d.subsistema_id = v.subsistema_id
         WHERE v.dias = DAY(LAST_DAY(MAKEDATE(v.ano, 1) + INTERVAL (v.mes - 1) MONTH))
           AND v.subsistema_id IN ($marcas)
           AND v.ano BETWEEN ? AND ?
         GROUP BY v.ano, d.nome
         HAVING COUNT(*) = 12
         ORDER BY v.ano";
$res2 = consultar($conn, $sql2, $tSub . 'ii', array_merge($f['sub'], [$f['ini'], $f['fim']]));

$anos = [];
$series = [];
while ($r = $res2->fetch_assoc()) {
    $anos[$r['ano']] = true;
    $series[$r['nome']][$r['ano']] = round($r['energia_mwh'] / 1e6, 1); // TWh
}
$anos = array_keys($anos);
$anual = [];
foreach ($series as $nome => $vals) {
    $anual[] = ['name' => $nome,
                'data' => array_map(fn($a) => $vals[$a] ?? null, $anos)];
}

echo json_encode([
    'ate'    => sprintf('%02d/%04d', $mes_ref, $ano_ref),
    'resumo' => $resumo,
    'anual'  => ['anos' => $anos, 'series' => $anual]
]);
$conn->close();