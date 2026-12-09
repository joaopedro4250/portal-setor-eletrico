<?php
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../config/filtros.php';

$marcas = implode(',', array_fill(0, count($f['sub']), '?'));
$tipos  = str_repeat('s', count($f['sub']));

// últimos 12 meses completos x 12 anteriores (os cartões ignoram o filtro de anos)
$sql = "WITH completos AS (
            SELECT ano, mes, ano*12 + mes AS n, SUM(energia_mwh) AS energia_mwh
            FROM vw_carga_mensal
            WHERE dias = DAY(LAST_DAY(MAKEDATE(ano, 1) + INTERVAL (mes - 1) MONTH))
              AND subsistema_id IN ($marcas)
            GROUP BY ano, mes
        ), ref AS (SELECT MAX(n) AS n_max FROM completos)
        SELECT MAX(r.n_max) AS n_max,
               SUM(CASE WHEN c.n > r.n_max - 12 THEN c.energia_mwh END) AS atual,
               SUM(CASE WHEN c.n <= r.n_max - 12 AND c.n > r.n_max - 24
                        THEN c.energia_mwh END) AS anterior
        FROM completos c CROSS JOIN ref r";
$a = consultar($conn, $sql, $tipos, $f['sub'])->fetch_assoc();

$ano_ref = intdiv($a['n_max'] - 1, 12);
$mes_ref = $a['n_max'] - $ano_ref * 12;

$p = consultar($conn,
    "SELECT data, SUM(carga_mwmed) AS carga
     FROM fato_carga_diaria
     WHERE subsistema_id IN ($marcas)
     GROUP BY data ORDER BY carga DESC LIMIT 1",
    $tipos, $f['sub'])->fetch_assoc();

echo json_encode([
    'ate'          => sprintf('%02d/%04d', $mes_ref, $ano_ref),
    'energia_twh'  => round($a['atual'] / 1e6, 1),
    'variacao_pct' => $a['anterior'] ? round(($a['atual'] / $a['anterior'] - 1) * 100, 1) : null,
    'pico_data'    => $p['data'],
    'pico_gw'      => round($p['carga'] / 1000, 1)
]);
$conn->close();