<?php
$conn = new mysqli('localhost', 'portal_leitura', 'senha', 'portal_energia', 3306);
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(['erro' => 'Falha na conexão com o banco']);
    exit;
}
$conn->set_charset('utf8mb4');