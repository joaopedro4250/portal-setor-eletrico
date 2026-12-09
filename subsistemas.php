<?php
$titulo  = 'Subsistemas';
$pagina  = 'subsistemas';
$scripts = [
    'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
    'assets/js/detalhe.js',
    'assets/js/subsistemas.js'
];
include __DIR__ . '/views/partials/head.php';
?>
<section class="secao">
    <div class="secao-topo">
        <h2>Quem consome o quê</h2>
        <span class="nota-secao">12 meses completos, comparados aos 12 anteriores · clique numa região para ver o detalhe</span>
    </div>
    <div class="ranking" id="ranking"></div>
</section>

<section class="secao">
    <div class="secao-topo">
        <h2>Evolução mensal por região</h2>
        <span class="nota-secao">GWh por mês, cada região na sua escala · clique num ponto para ver o mês</span>
    </div>
    <div class="multiplos" id="multiplos"></div>
</section>

<section class="secao">
    <div class="duplo">
        <div>
            <div class="secao-topo">
                <h2>Energia por ano</h2>
                <span class="nota-secao">TWh, só anos completos · clique numa barra</span>
            </div>
            <div id="gAnual"></div>
        </div>
        <div>
            <div class="secao-topo">
                <h2>Crescimento acumulado</h2>
                <span class="nota-secao">primeiro ano do filtro = 100 · clique num ponto</span>
            </div>
            <div id="gIndice"></div>
        </div>
    </div>
</section>

<?php include __DIR__ . '/views/partials/gaveta.php'; ?>
<?php include __DIR__ . '/views/partials/foot.php'; ?>