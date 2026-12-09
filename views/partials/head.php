<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?= htmlspecialchars($titulo) ?> | Portal do Setor Elétrico</title>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600&display=swap">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
    <link rel="stylesheet" href="assets/css/portal.css">
</head>
<body>
<?php include __DIR__ . '/sidebar.php'; ?>
<main class="conteudo">
    <header class="topo">
        <div>
            <p class="fonte">Fonte: ONS, Carga de Energia Diária</p>
            <h1><?= htmlspecialchars($titulo) ?></h1>
            <p class="manchete" id="manchete"></p>
        </div>
        <span class="chip-filtros" id="chipFiltros"></span>
    </header>