const CORES = Portal.cores;
const fmt = Portal.fmt;
const MES_EXT = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

let graficos = [];

function sinal(v) {
  return v >= 0 ? "+" : "−";
}

function limparGraficos() {
  graficos.forEach(function (g) {
    try {
      g.destroy();
    } catch (e) {}
  });
  graficos = [];
  $("#gMensal, #gSemana, #gCalor, #escalaCalor").empty();
}

function desenhar(seletor, opcoes) {
  const g = Portal.desenhar(seletor, opcoes);
  graficos.push(g);
  return g;
}

function seguro(destino, fn) {
  try {
    fn();
  } catch (e) {
    $(destino).html(
      '<p class="vazio">Erro ao montar esta seção: ' + e.message + "</p>",
    );
    console.error(e);
  }
}

function manchete(d) {
  if (!d.sistema) {
    $("#manchete").text("");
    return;
  }
  let iMax = 0,
    iMin = 0;
  d.sistema.forEach(function (v, i) {
    if (v > d.sistema[iMax]) {
      iMax = i;
    }
    if (v < d.sistema[iMin]) {
      iMin = i;
    }
  });
  let texto =
    "A carga é mais alta em <b>" +
    MES_EXT[iMax] +
    "</b> (" +
    sinal(d.sistema[iMax] - 100) +
    fmt(Math.abs(d.sistema[iMax] - 100)) +
    "% sobre a média do ano) e mais baixa em <b>" +
    MES_EXT[iMin] +
    "</b> (" +
    sinal(d.sistema[iMin] - 100) +
    fmt(Math.abs(d.sistema[iMin] - 100)) +
    "%)";

  // média dos índices das regiões selecionadas, por dia da semana
  const medias = d.semana.dias.map(function (_, i) {
    const vals = d.semana.series
      .map(function (s) {
        return s.data[i];
      })
      .filter(function (v) {
        return v !== null;
      });
    return vals.length
      ? vals.reduce(function (a, b) {
          return a + b;
        }, 0) / vals.length
      : null;
  });
  const uteis = medias.slice(0, 5);
  const domingo = medias[6];
  if (
    domingo !== null &&
    uteis.every(function (v) {
      return v !== null;
    })
  ) {
    const util =
      uteis.reduce(function (a, b) {
        return a + b;
      }, 0) / 5;
    const queda = (domingo / util - 1) * 100;
    texto +=
      ". Aos domingos, a carga fica <b>" +
      fmt(Math.abs(queda)) +
      "%</b> " +
      (queda < 0 ? "abaixo" : "acima") +
      " da de um dia útil";
  }
  $("#manchete").html(texto + ".");
}

function perfilMensal(d) {
  if (!d.mensal.length) {
    $("#gMensal").html(
      '<p class="vazio">Nenhum ano completo dentro do filtro selecionado.</p>',
    );
    return;
  }
  desenhar("#gMensal", {
    chart: { type: "line", height: 340 },
    series: d.mensal,
    colors: d.mensal.map(function (s) {
      return CORES[s.name];
    }),
    stroke: { curve: "straight", width: 2.5 },
    markers: { size: 3, strokeWidth: 0 },
    dataLabels: { enabled: false },
    xaxis: { categories: d.meses },
    yaxis: {
      labels: {
        formatter: function (v) {
          return fmt(v, 0);
        },
      },
    },
    annotations: {
      yaxis: [{ y: 100, borderColor: "#16221B", strokeDashArray: 4 }],
    },
    tooltip: {
      shared: true,
      intersect: false,
      y: {
        formatter: function (v) {
          return v === null ? "—" : fmt(v);
        },
      },
    },
    legend: {
      position: "top",
      horizontalAlign: "left",
      markers: { radius: 2 },
    },
  });
}

function semana(d) {
  if (!d.semana.series.length) {
    $("#gSemana").html(
      '<p class="vazio">Sem dados para o filtro selecionado.</p>',
    );
    return;
  }
  desenhar("#gSemana", {
    chart: { type: "line", height: 340 },
    series: d.semana.series,
    colors: d.semana.series.map(function (s) {
      return CORES[s.name];
    }),
    stroke: { curve: "straight", width: 2.5 },
    markers: { size: 4, strokeWidth: 0 },
    dataLabels: { enabled: false },
    xaxis: { categories: d.semana.dias },
    yaxis: {
      labels: {
        formatter: function (v) {
          return fmt(v, 0);
        },
      },
    },
    annotations: {
      yaxis: [{ y: 100, borderColor: "#16221B", strokeDashArray: 4 }],
    },
    tooltip: {
      shared: true,
      intersect: false,
      y: {
        formatter: function (v) {
          return v === null ? "—" : fmt(v);
        },
      },
    },
    legend: {
      position: "top",
      horizontalAlign: "left",
      markers: { radius: 2 },
    },
  });
}

function calor(d) {
  $("#escalaCalor").empty();
  if (!d.calor.length) {
    $("#gCalor").html(
      '<p class="vazio">Sem dados para o filtro selecionado.</p>',
    );
    return;
  }
  // o primeiro grupo do heatmap fica embaixo; invertido, o ano mais antigo aparece no topo
  const linhas = d.calor.slice().reverse();
  const anos = linhas.map(function (s) {
    return Number(s.name);
  });
  const gw = linhas.map(function (s) {
    return s.data;
  });

  // desvio (%) de cada mês sobre a média do próprio ano
  const desvio = gw.map(function (row) {
    const v = row.filter(function (x) {
      return x !== null;
    });
    const media = v.length
      ? v.reduce(function (a, b) {
          return a + b;
        }, 0) / v.length
      : 0;
    return row.map(function (x) {
      return x === null || !media
        ? null
        : Math.round((x / media - 1) * 1000) / 10;
    });
  });

  const todos = [].concat.apply([], desvio).filter(function (x) {
    return x !== null;
  });
  const m = Math.max.apply(null, todos.map(Math.abs).concat([1]));

  // sete faixas proporcionais ao maior desvio:
  // verde (abaixo da média) → neutro → laranja (acima da média)
  const cortes = [-1, -0.6, -0.25, -0.08, 0.08, 0.25, 0.6, 1].map(function (f) {
    return f * m;
  });
  const paleta = [
    "#3E8E65",
    "#7DB79A",
    "#BFDCCB",
    "#EEEBDD",
    "#F8D4A8",
    "#F2A95C",
    "#E27A17",
  ];
  const faixas = paleta.map(function (cor, i) {
    return {
      from: cortes[i] - (i === 0 ? 0.001 : 0),
      to: cortes[i + 1] + (i === paleta.length - 1 ? 0.001 : 0),
      color: cor,
    };
  });

  const series = linhas.map(function (s, i) {
    return {
      name: s.name,
      data: desvio[i].map(function (v, j) {
        return { x: d.meses[j], y: v };
      }),
    };
  });

  desenhar("#gCalor", {
    chart: {
      type: "heatmap",
      height: 90 + 42 * series.length,
      events: {
        dataPointSelection: function (e, ctx, cfg) {
          const ano = anos[cfg.seriesIndex];
          if (!ano || cfg.dataPointIndex < 0) {
            return;
          }
          Selecao.alternar({
            reg: null,
            ano: ano,
            mes: cfg.dataPointIndex + 1,
          });
        },
      },
    },
    states: { active: { filter: { type: "none" } } },
    series: series,
    plotOptions: {
      heatmap: {
        radius: 0,
        enableShades: false,
        colorScale: { ranges: faixas },
      },
    },
    stroke: { width: 3, colors: ["#F5F3EC"] },
    dataLabels: {
      enabled: true,
      style: { colors: ["#16221B"], fontSize: "12px", fontWeight: 500 },
      formatter: function (val, opts) {
        const v = gw[opts.seriesIndex][opts.dataPointIndex];
        return v === null || v === undefined ? "" : fmt(v, 1);
      },
    },
    xaxis: { position: "top" },
    tooltip: {
      y: {
        formatter: function (val, opts) {
          const v = gw[opts.seriesIndex][opts.dataPointIndex];
          const dv = desvio[opts.seriesIndex][opts.dataPointIndex];
          if (v === null || v === undefined) {
            return "sem dados";
          }
          return (
            fmt(v) +
            " GW · " +
            (dv >= 0 ? "+" : "−") +
            fmt(Math.abs(dv)) +
            "% vs média do ano"
          );
        },
      },
    },
    legend: { show: false },
  });

  // escala de cores embaixo do mapa
  $("#escalaCalor").html(
    "<span>abaixo da média do ano</span>" +
      paleta
        .map(function (cor) {
          return '<i style="background:' + cor + '"></i>';
        })
        .join("") +
      "<span>acima da média do ano</span>",
  );
}

function carregar() {
  $.getJSON("api/sazonalidade.php?" + Portal.qs())
    .done(function (d) {
      limparGraficos();
      seguro("#manchete", function () {
        manchete(d);
      });
      seguro("#gMensal", function () {
        perfilMensal(d);
      });
      seguro("#gSemana", function () {
        semana(d);
      });
      seguro("#gCalor", function () {
        calor(d);
      });
    })
    .fail(function () {
      $("#gMensal").html(
        '<p class="vazio">Não foi possível carregar os dados. Abra o console (F12) para ver o erro.</p>',
      );
    });
}

Portal.aoMudar(carregar);
