const IDS = { 'Norte': 'N', 'Nordeste': 'NE', 'Sul': 'S', 'Sudeste/Centro-Oeste': 'SE' };

// estado da seleção, compartilhado entre os gráficos da página
const Selecao = (function () {
    let atual = { reg: null, ano: null, mes: null };
    const ouvintes = [];

    function notificar() {
        ouvintes.forEach(function (fn) { fn(Object.assign({}, atual)); });
    }

    return {
        get: function () { return Object.assign({}, atual); },
        aoMudar: function (fn) { ouvintes.push(fn); },
        // clicar de novo no mesmo item desmarca
        alternar: function (parcial) {
            const igual = Object.keys(parcial).every(function (k) { return atual[k] === parcial[k]; });
            if (igual) {
                Object.keys(parcial).forEach(function (k) { atual[k] = null; });
            } else {
                Object.assign(atual, parcial);
            }
            if (!atual.ano) { atual.mes = null; }
            notificar();
        },
        limpar: function () {
            atual = { reg: null, ano: null, mes: null };
            notificar();
        }
    };
})();

(function () {
    let ultimo = null;
    let pedido = 0;

    function esc(t) { return $('<div>').text(t).html(); }

    function celula(v, tipo) {
        if (v === null || v === undefined) { return '—'; }
        if (tipo === 'num0') { return Portal.fmt(Number(v), 0); }
        if (tipo === 'num1') { return Portal.fmt(Number(v), 1); }
        if (tipo === 'pct')  { return (v > 0 ? '+' : v < 0 ? '−' : '') + Portal.fmt(Math.abs(Number(v)), 1) + '%'; }
        if (tipo === 'data') { return String(v).split('-').reverse().join('/'); }
        return esc(String(v));
    }

    function tabela(d) {
        if (!d.linhas.length) { return '<p class="vazio">Sem dados para esta seleção.</p>'; }
        const cab = d.colunas.map(function (c) {
            const num = !(c.tipo === 'txt' || c.tipo === 'data');
            return '<th class="' + (num ? 'num' : '') + '">' + esc(c.rot) + '</th>';
        }).join('');
        const corpo = d.linhas.map(function (l) {
            return '<tr>' + d.colunas.map(function (c) {
                const v = l[c.k];
                let cls = (c.tipo === 'txt' || c.tipo === 'data') ? '' : 'num';
                if (c.tipo === 'pct' && v !== null) { cls += v >= 0 ? ' sobe' : ' cai'; }
                return '<td class="' + cls + '">' + celula(v, c.tipo) + '</td>';
            }).join('') + '</tr>';
        }).join('');
        return '<table><thead><tr>' + cab + '</tr></thead><tbody>' + corpo + '</tbody></table>';
    }

    function abrir(aberta) {
        $('#gaveta').toggleClass('aberta', aberta).attr('aria-hidden', !aberta);
        $('body').toggleClass('com-gaveta', aberta);
    }

    function atualizar(s) {
        if (!s.reg && !s.ano) { pedido++; abrir(false); return; }
        const meu = ++pedido;
        abrir(true);
        $('#detTabela').html('<p class="vazio">Carregando…</p>');

        let url = 'api/detalhe.php?' + Portal.qs();
        if (s.reg) { url += '&reg=' + encodeURIComponent(s.reg); }
        if (s.ano) { url += '&ano=' + s.ano; }
        if (s.mes) { url += '&mes=' + s.mes; }

        $.getJSON(url).done(function (d) {
            if (meu !== pedido) { return; }   // chegou uma resposta antiga, ignora
            ultimo = d;
            $('#detTitulo').text(d.titulo);
            $('#detInfo').text(d.linhas.length + ' linha(s) · fonte: ONS');
            $('#detTabela').html(tabela(d));
        }).fail(function () {
            if (meu !== pedido) { return; }
            ultimo = null;
            $('#detTabela').html('<p class="vazio">Não foi possível carregar o detalhe. Veja o console (F12).</p>');
        });
    }

    function baixar() {
        if (!ultimo || !ultimo.linhas.length) { alert('Não há dados para baixar.'); return; }
        if (typeof XLSX === 'undefined') { alert('A biblioteca de Excel não carregou (precisa de internet).'); return; }

        const linhas = ultimo.linhas.map(function (l) {
            const o = {};
            ultimo.colunas.forEach(function (c) {
                o[c.rot] = c.tipo === 'data' ? String(l[c.k]).split('-').reverse().join('/') : l[c.k];
            });
            return o;
        });
        const ws = XLSX.utils.json_to_sheet(linhas);
        ws['!cols'] = ultimo.colunas.map(function (c) { return { wch: Math.max(14, c.rot.length + 2) }; });

        const sobre = XLSX.utils.aoa_to_sheet([
            ['Portal do Setor Elétrico'],
            [ultimo.titulo],
            ['Fonte: ONS, Carga de Energia Diária'],
            ['Gerado em: ' + new Date().toLocaleString('pt-BR')]
        ]);

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Dados');
        XLSX.utils.book_append_sheet(wb, sobre, 'Sobre');
        XLSX.writeFile(wb, ultimo.arquivo + '.xlsx');
    }

    Selecao.aoMudar(atualizar);
    Portal.aoMudar(function () { Selecao.limpar(); });   // mudou o filtro global: a seleção antiga não vale mais

    $(function () {
        $('#btnExcel').on('click', baixar);
        $('#btnLimparSel').on('click', function () { Selecao.limpar(); });
    });
})();