// Aviso automático: compara o ritmo dos últimos 3 meses com o dos 9 meses anteriores.
// Funciona sozinho: escuta a resposta de api/previsao.php e preenche a div #aviso.
(function () {
  const fmt = Portal.fmt;
  const LIMITE = 5; // diferença, em pontos percentuais, a partir da qual o aviso aparece

  // variação (%) da soma dos meses de..ate sobre a soma dos mesmos meses do ano anterior
  function variacao(real, de, ate) {
    let atual = 0;
    let anterior = 0;
    for (let i = de; i <= ate; i++) {
      if (
        real[i] === null ||
        real[i] === undefined ||
        real[i - 12] === null ||
        real[i - 12] === undefined
      ) {
        return null;
      }
      atual += real[i];
      anterior += real[i - 12];
    }
    return anterior ? (atual / anterior - 1) * 100 : null;
  }

  function analisar(s) {
    let iUlt = -1;
    s.real.forEach(function (v, i) {
      if (v !== null) {
        iUlt = i;
      }
    });
    if (iUlt < 23) {
      return null;
    }
    const recente = variacao(s.real, iUlt - 2, iUlt);
    const anterior = variacao(s.real, iUlt - 11, iUlt - 3);
    if (recente === null || anterior === null) {
      return null;
    }
    return {
      id: s.id,
      nome: s.nome,
      recente: recente,
      anterior: anterior,
      dif: recente - anterior,
      iUlt: iUlt,
    };
  }

  function pct(v) {
    return (v >= 0 ? "+" : "−") + fmt(Math.abs(v)) + "%";
  }

  function montar(d) {
    const alvo = $("#aviso");
    if (!alvo.length) {
      return;
    }
    alvo.empty();
    if (!d || d.vazio || !d.series) {
      return;
    }

    const lista = d.series.map(analisar).filter(function (a) {
      return a && Math.abs(a.dif) >= LIMITE;
    });
    if (!lista.length) {
      return;
    }

    // o total primeiro; depois, o desvio mais forte
    lista.sort(function (a, b) {
      if (a.id === "TOTAL") {
        return -1;
      }
      if (b.id === "TOTAL") {
        return 1;
      }
      return Math.abs(b.dif) - Math.abs(a.dif);
    });

    const ref = lista[0];
    const periodo =
      Portal.rotuloMes(d.meses[ref.iUlt - 2]) +
      " a " +
      Portal.rotuloMes(d.meses[ref.iUlt]);
    const itens = lista
      .map(function (a) {
        return (
          "<li><b>" +
          a.nome +
          "</b>: " +
          pct(a.recente) +
          " sobre o ano anterior nos últimos 3 meses, contra " +
          pct(a.anterior) +
          " nos 9 meses antes (diferença de " +
          fmt(Math.abs(a.dif)) +
          " p.p.)</li>"
        );
      })
      .join("");

    alvo.html(
      "<b>Atenção:</b> o ritmo dos últimos 3 meses (" +
        periodo +
        ") é bem diferente do dos meses anteriores." +
        "<ul>" +
        itens +
        "</ul>" +
        "<p>Os métodos que seguem o patamar recente projetam que esse ritmo continua; a base (repetir o ano anterior) assume que não. " +
        "A realidade pode ficar em qualquer ponto entre as duas leituras, então a previsão depende bastante dessa hipótese.</p>",
    );
  }

  $(document).ajaxComplete(function (ev, xhr, opcoes) {
    if (opcoes && opcoes.url && opcoes.url.indexOf("api/previsao.php") !== -1) {
      montar(xhr.responseJSON);
    }
  });
})();
