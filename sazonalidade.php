<?php
$titulo  = 'Sazonalidade';
$pagina  = 'sazonalidade';
$scripts = [
    'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
    'assets/js/detalhe.js',
    'assets/js/sazonalidade.js'
];
include __DIR__ . '/views/partials/head.php';
?>
<section class="secao">
    <div class="duplo">
        <div>
            <div class="secao-topo">
                <h2>O ano em perfil</h2>
                <span class="nota-secao">100 = média do ano, carga média em MW</span>
            </div>
            <div id="gMensal"></div>
        </div>
        <div>
            <div class="secao-topo">
                <h2>Dia da semana</h2>
                <span class="nota-secao">100 = média do próprio mês</span>
            </div>
            <div id="gSemana"></div>
        </div>
    </div>
</section>

<section class="secao">
    <div class="secao-topo">
        <h2>Mapa de calor</h2>
        <span class="nota-secao">número = GW médios do sistema · verde abaixo e laranja acima da média do próprio ano · clique numa célula para ver o mês</span>
    </div>
    <div id="gCalor"></div>
    <div class="escala" id="escalaCalor"></div>
</section>

<?php include __DIR__ . '/views/partials/gaveta.php'; ?>
<?php include __DIR__ . '/views/partials/foot.php'; ?>