<?php
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/../config/db.php';
require __DIR__ . '/../config/filtros.php';

$marcas = implode(',', array_fill(0, count($f['sub']), '?'));
$tipos  = str_repeat('s', count($f['sub'])) . 'ii';
$params = array_merge($f['sub'], [$f['ini'], $f['fim']]);

$sql = "SELECT v.ano, v.mes, d.nome, v.energia_mwh
        FROM vw_carga_mensal v
        JOIN dim_subsistema d ON d.subsistema_id = v.subsistema_id
        WHERE v.dias = DAY(LAST_DAY(MAKEDATE(v.ano, 1) + INTERVAL (v.mes - 1) MONTH))
          AND v.subsistema_id IN ($marcas)
          AND v.ano BETWEEN ? AND ?
        ORDER BY v.ano, v.mes";
$res = consultar($conn, $sql, $tipos, $params);

$meses = [];
$series = [];
while ($r = $res->fetch_assoc()) {
    $chave = sprintf('%04d-%02d', $r['ano'], $r['mes']);
    $meses[$chave] = true;
    $series[$r['nome']][$chave] = round($r['energia_mwh'] / 1000, 1); // GWh
}

$categorias = array_keys($meses);
$saida = [];
foreach ($series as $nome => $valores) {
    $saida[] = [
        'name' => $nome,
        'data' => array_map(fn($m) => $valores[$m] ?? null, $categorias)
    ];
}

echo json_encode(['categorias' => $categorias, 'series' => $saida]);
$conn->close();