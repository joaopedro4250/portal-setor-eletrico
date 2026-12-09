<?php
$itens = [
    'geral'        => ['index.php',        'bi-speedometer2',   'Visão geral'],
    'subsistemas'  => ['subsistemas.php',  'bi-geo-alt',        'Subsistemas'],
    'sazonalidade' => ['sazonalidade.php', 'bi-calendar3',      'Sazonalidade'],
    'previsao'     => ['previsao.php',     'bi-graph-up-arrow', 'Previsão'],
];
?>
<nav class="menu">
    <div class="menu-logo"><i class="bi bi-lightning-charge-fill"></i></div>
    <?php foreach ($itens as $chave => [$url, $icone, $rotulo]): ?>
        <a href="<?= $url ?>" class="menu-item <?= $chave === $pagina ? 'ativo' : '' ?>" title="<?= $rotulo ?>">
            <i class="bi <?= $icone ?>"></i>
        </a>
    <?php endforeach; ?>
    <div class="menu-fim">
        <button type="button" class="menu-item" id="btnFiltros" title="Filtros"><i class="bi bi-funnel"></i></button>
    </div>
</nav>

<aside class="painel-filtros" id="painelFiltros" aria-hidden="true">
    <h2>Filtros</h2>
    <fieldset>
        <legend>Subsistemas</legend>
        <label><input type="checkbox" name="sub" value="N"> Norte</label>
        <label><input type="checkbox" name="sub" value="NE"> Nordeste</label>
        <label><input type="checkbox" name="sub" value="S"> Sul</label>
        <label><input type="checkbox" name="sub" value="SE"> Sudeste/Centro-Oeste</label>
    </fieldset>
    <label>Ano inicial
        <select id="anoIni"><?php foreach (range(2020, 2026) as $a) echo "<option>$a</option>"; ?></select>
    </label>
    <label>Ano final
        <select id="anoFim"><?php foreach (range(2020, 2026) as $a) echo "<option>$a</option>"; ?></select>
    </label>
    <div class="botoes">
        <button type="button" id="btnAplicar">Aplicar</button>
        <button type="button" id="btnLimpar" class="secundario">Limpar</button>
    </div>
</aside>
<div class="veu" id="veu"></div>