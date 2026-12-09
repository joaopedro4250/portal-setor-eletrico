<?php
$titulo  = 'Previsão';
$pagina  = 'previsao';
$scripts = [
    'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
    'assets/js/previsao.js',
    'assets/js/aviso.js'
];
include __DIR__ . '/views/partials/head.php';
?>
<section class="numeros" id="numeros"></section>
<div class="aviso" id="aviso"></div>

<section class="secao">
    <div class="secao-topo">
        <h2>Próximos 12 meses</h2>
        <button type="button" class="btn-excel" id="btnExcelPrev"><i class="bi bi-download"></i> Baixar previsão (Excel)</button>
    </div>
    <div class="leg-prev">
        <span><i style="border-color:#1F6F4A"></i>Real</span>
        <span><i class="tracejado" style="border-color:#8A948D"></i>Previsto no teste (últimos 12 meses)</span>
        <span><i style="border-color:#E8892B"></i>Previsão</span>
        <span><i class="faixa"></i>Faixa de 80%</span>
    </div>
    <div id="gTotal"></div>
</section>

<section class="secao">
    <div class="secao-topo">
        <h2>Mês a mês, por região</h2>
        <span class="nota-secao">barra = faixa de 80% · traço = previsão · círculo = mesmo mês do ano anterior</span>
    </div>
    <div class="multiplos" id="multiplos"></div>
</section>

<section class="secao">
    <div class="secao-topo">
        <h2>Quanto o modelo erra</h2>
        <span class="nota-secao">teste nos últimos 12 meses conhecidos, contra repetir o mesmo mês do ano anterior</span>
    </div>
    <div class="leg-prev">
        <span><i class="pt cheio"></i>método escolhido (verde: erra menos · laranja: erra mais · cinza: empate)</span>
        <span><i class="pt"></i>base: repete o mesmo mês do ano anterior</span>
    </div>
    <p class="leitura" id="leitura"></p>
    <div class="rolagem" id="erros"></div>
</section>

<section class="secao">
    <div class="secao-topo">
        <h2>Como foi feito</h2>
    </div>
    <p class="metodo" id="metodo"></p>
</section>

<?php include __DIR__ . '/views/partials/foot.php'; ?>