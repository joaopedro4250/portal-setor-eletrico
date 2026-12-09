<?php
$titulo  = 'Visão geral';
$pagina  = 'geral';
$scripts = ['assets/js/geral.js'];
include __DIR__ . '/views/partials/head.php';
?>
<section class="numeros" id="numeros"></section>

<section class="secao">
    <div class="secao-topo">
        <h2>Energia mensal por subsistema</h2>
        <span class="nota-secao">GWh por mês, só meses completos</span>
    </div>
    <div id="grafico"></div>
</section>
<?php include __DIR__ . '/views/partials/foot.php'; ?>