const CORES = Portal.cores;
const fmt = Portal.fmt;
const ORDEM = Portal.ordem;

let graficos = [];

function porOrdem(a, b) {
    return ORDEM.indexOf(a.name || a.nome) - ORDEM.indexOf(b.name || b.nome);
}

function sinal(v) { return v >= 0 ? '+' : '−'; }

function limparGraficos() {
    graficos.forEach(function (g) { try { g.destroy(); } catch (e) {} });
    graficos = [];
    $('#gAnual, #gIndice').empty();
}

function desenhar(seletor, opcoes) {
    const g = Portal.desenhar(seletor, opcoes);
    graficos.push(g);
    return g;
}

// roda um trecho e, se der erro, mostra no bloco em vez de deixar vazio
function seguro(destino, fn) {
    try { fn(); }
    catch (e) {
        $(destino).html('<p class="vazio">Erro ao montar esta seção: ' + e.message + '</p>');
        console.error(e);
    }
}

// região selecionada fica normal, as outras esmaecem
function destacar(s) {
    $('.linha-reg[data-reg], .multiplo[data-reg]').each(function () {
        const r = String($(this).data('reg'));
        $(this).toggleClass('sel', s.reg === r)
               .toggleClass('apagada', !!s.reg && s.reg !== r);
    });
}

function manchete(resumo, ate) {
    if (!resumo.length) { $('#manchete').text(''); return; }
    if (resumo.length === 1) {
        const s = resumo[0];
        $('#manchete').html('<b>' + s.nome + '</b> somou <b>' + fmt(s.atual_twh) +
                            ' TWh</b> nos 12 meses até <b>' + ate + '</b>.');
        return;
    }
    const porPart = resumo.slice().sort(function (a, b) { return b.participacao - a.participacao; });
    const maior = porPart[0];
    let texto = '<b>' + maior.nome + '</b> concentra <b>' + fmt(maior.participacao) + '%</b> da energia';

    const comVar = resumo.filter(function (s) { return s.variacao_pct !== null; });
    if (comVar.length > 1) {
        const topo = comVar.slice().sort(function (a, b) { return b.variacao_pct - a.variacao_pct; })[0];
        const verbo = topo.variacao_pct >= 0 ? 'é a que mais cresce' : 'é a que menos cai';
        texto += '; <b>' + topo.nome + '</b> ' + verbo + ', <b>' +
                 sinal(topo.variacao_pct) + fmt(Math.abs(topo.variacao_pct)) + '%</b> em 12 meses';
    }
    $('#manchete').html(texto + '.');
}

function ranking(resumo) {
    const cab = '<div class="linha-reg cab"><span>Região</span><span></span>' +
                '<span class="dir">Energia</span><span class="dir">Participação</span>' +
                '<span class="dir">Variação anual</span></div>';

    const linhas = resumo.map(function (s) {
        const v = s.variacao_pct;
        const cls = v === null ? '' : (v >= 0 ? 'sobe' : 'cai');
        const txtV = v === null ? '—' : sinal(v) + fmt(Math.abs(v)) + '%';
        const part = s.participacao === null ? 0 : s.participacao;
        return '<div class="linha-reg" data-reg="' + IDS[s.nome] + '" title="Clique para ver o detalhe">' +
               '<span class="nome"><i class="amostra" style="background:' + CORES[s.nome] + '"></i>' + s.nome + '</span>' +
               '<span class="trilho"><i style="width:' + part + '%;background:' + CORES[s.nome] + '"></i></span>' +
               '<span class="twh">' + fmt(s.atual_twh) + '<small> TWh</small></span>' +
               '<span class="pct">' + fmt(part) + '%</span>' +
               '<span class="var ' + cls + '">' + txtV + '</span></div>';
    }).join('');

    $('#ranking').html(cab + linhas);
}

function multiplosMensais(m) {
    if (!m.series.length) {
        $('#multiplos').html('<p class="vazio">Sem dados para o filtro selecionado.</p>');
        return;
    }
    const rotulos = m.categorias.map(Portal.rotuloMes);
    const series = m.series.slice().sort(porOrdem);

    $('#multiplos').html(series.map(function (s, i) {
        return '<div class="multiplo" data-reg="' + IDS[s.name] + '">' +
               '<h3><i class="amostra" style="background:' + CORES[s.name] + '"></i>' + s.name + '</h3>' +
               '<p class="faixa" id="fx' + i + '"></p><div id="mm' + i + '"></div></div>';
    }).join(''));

    series.forEach(function (s, i) {
        let iMin = -1, iMax = -1;
        s.data.forEach(function (v, j) {
            if (v === null) { return; }
            if (iMin < 0 || v < s.data[iMin]) { iMin = j; }
            if (iMax < 0 || v > s.data[iMax]) { iMax = j; }
        });
        if (iMin >= 0) {
            $('#fx' + i).text('Menor: ' + fmt(s.data[iMin], 0) + ' GWh (' + rotulos[iMin] + ')  ·  Maior: ' +
                              fmt(s.data[iMax], 0) + ' GWh (' + rotulos[iMax] + ')');
        }
        desenhar('#mm' + i, {
            chart: {
                type: 'line', height: 180,
                events: {
                    click: function (e, ctx, cfg) {
                        const idx = cfg.dataPointIndex;
                        if (idx === undefined || idx < 0 || !m.categorias[idx]) { return; }
                        const p = m.categorias[idx].split('-');
                        Selecao.alternar({ reg: IDS[s.name], ano: parseInt(p[0], 10), mes: parseInt(p[1], 10) });
                    }
                }
            },
            series: [{ name: s.name, data: s.data }],
            colors: [CORES[s.name]],
            stroke: { curve: 'straight', width: 2 },
            dataLabels: { enabled: false },
            xaxis: { categories: rotulos, tickAmount: 4, labels: { rotate: 0 } },
            yaxis: { tickAmount: 3, labels: { formatter: function (v) { return fmt(v, 0); } } },
            tooltip: { y: { formatter: function (v) { return v === null ? '—' : fmt(v) + ' GWh'; } } },
            legend: { show: false }
        });
    });
}

function anuais(a) {
    const anos = a.anos;
    if (!anos.length) {
        $('#gAnual, #gIndice').html('<p class="vazio">Nenhum ano completo dentro do filtro selecionado.</p>');
        return;
    }
    const anual = a.series.slice().sort(porOrdem);

    seguro('#gAnual', function () {
        desenhar('#gAnual', {
            chart: {
                type: 'bar', stacked: true, height: 360,
                events: {
                    dataPointSelection: function (e, ctx, cfg) {
                        const serie = anual[cfg.seriesIndex];
                        if (!serie || cfg.dataPointIndex < 0) { return; }
                        Selecao.alternar({ reg: IDS[serie.name], ano: anos[cfg.dataPointIndex], mes: null });
                    }
                }
            },
            states: { active: { filter: { type: 'none' } } },
            series: anual,
            colors: anual.map(function (s) { return CORES[s.name]; }),
            xaxis: { categories: anos },
            plotOptions: { bar: { columnWidth: '55%' } },
            dataLabels: { enabled: false },
            yaxis: { labels: { formatter: function (v) { return fmt(v, 0); } } },
            tooltip: { shared: true, intersect: false,
                       y: { formatter: function (v) { return v === null ? '—' : fmt(v) + ' TWh'; } } },
            legend: { position: 'top', horizontalAlign: 'left', markers: { radius: 2 } }
        });
    });

    if (anos.length < 2) {
        $('#gIndice').html('<p class="vazio">Selecione ao menos dois anos completos para comparar o crescimento.</p>');
        return;
    }

    seguro('#gIndice', function () {
        const indice = anual.map(function (s) {
            const base = s.data.find(function (v) { return v !== null; });
            return {
                name: s.name,
                data: s.data.map(function (v) { return v === null ? null : Math.round(v / base * 1000) / 10; })
            };
        });

        desenhar('#gIndice', {
            chart: {
                type: 'line', height: 360,
                events: {
                    click: function (e, ctx, cfg) {
                        const idx = cfg.dataPointIndex;
                        if (idx === undefined || idx < 0 || anos[idx] === undefined) { return; }
                        Selecao.alternar({ reg: null, ano: anos[idx], mes: null });
                    }
                }
            },
            series: indice,
            colors: indice.map(function (s) { return CORES[s.name]; }),
            stroke: { curve: 'straight', width: 2.5 },
            markers: { size: 4, strokeWidth: 0 },
            xaxis: { categories: anos },
            yaxis: { labels: { formatter: function (v) { return fmt(v, 0); } } },
            tooltip: { shared: true, intersect: false,
                       y: { formatter: function (v) { return v === null ? '—' : fmt(v); } } },
            legend: { position: 'top', horizontalAlign: 'left', markers: { radius: 2 } }
        });
    });
}

// cliques no ranking e nos títulos dos gráficos pequenos (ligados uma vez só)
$(document).on('click', '#ranking .linha-reg[data-reg]', function () {
    Selecao.alternar({ reg: String($(this).data('reg')), ano: null, mes: null });
});
$(document).on('click', '#multiplos .multiplo h3', function () {
    Selecao.alternar({ reg: String($(this).closest('.multiplo').data('reg')), ano: null, mes: null });
});

Selecao.aoMudar(destacar);

function carregar() {
    $.when(
        $.getJSON('api/subsistemas.php?' + Portal.qs()),
        $.getJSON('api/carga_mensal.php?' + Portal.qs())
    ).done(function (r1, r2) {
        const d = r1[0], m = r2[0];
        limparGraficos();
        d.resumo.sort(porOrdem);

        seguro('#ranking',   function () { manchete(d.resumo, d.ate); ranking(d.resumo); });
        seguro('#multiplos', function () { multiplosMensais(m); });
        seguro('#gAnual',    function () { anuais(d.anual); });

        destacar(Selecao.get());
    }).fail(function () {
        $('#ranking').html('<p class="vazio">Não foi possível carregar os dados. Abra o console (F12) para ver o erro.</p>');
    });
}

Portal.aoMudar(carregar);