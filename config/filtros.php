<?php
const SUBSISTEMAS = ['N', 'NE', 'S', 'SE'];

$sub = array_values(array_intersect(explode(',', $_GET['sub'] ?? ''), SUBSISTEMAS));
if (!$sub) { $sub = SUBSISTEMAS; }

$ini = max(2000, min(2100, (int)($_GET['ini'] ?? 2020)));
$fim = max(2000, min(2100, (int)($_GET['fim'] ?? 2026)));
if ($ini > $fim) { [$ini, $fim] = [$fim, $ini]; }

$f = ['sub' => $sub, 'ini' => $ini, 'fim' => $fim];

function consultar(mysqli $conn, string $sql, string $tipos = '', array $params = []): mysqli_result {
    $stmt = $conn->prepare($sql);
    if ($tipos !== '') { $stmt->bind_param($tipos, ...$params); }
    $stmt->execute();
    return $stmt->get_result();
}