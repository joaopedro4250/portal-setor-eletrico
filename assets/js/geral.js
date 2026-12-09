const CORES = Portal.cores;
const fmt = Portal.fmt;
const ORDEM = Portal.ordem;

let grafico = null;

function numero(rotulo, valor, unidade, nota) {
  return (
    '<div class="numero"><div class="rotulo">' +
    rotulo +
    "</div>" +
    '<div class="valor">' +
    valor +
    (unidade ? "<small>" + unidade + "</small>" : "") +
    "</div>" +
    (nota ? '<div class="nota">' + nota + "</div>" : "") +
    "</div>"
  );
}

function carregarNumeros() {
  $.getJSON("api/kpis.php?" + Portal.qs(), function (k) {
    const v = k.variacao_pct;
    const variacao =
      v === null ? "—" : (v >= 0 ? "+" : "−") + fmt(Math.abs(v)) + "%";

    $("#numeros").html(
      numero(
        "Energia nos 12 meses até " + k.ate,
        fmt(k.energia_twh),
        "TWh",
        "",
      ) +
        numero("Variação sobre os 12 meses anteriores", variacao, "", "") +
        numero(
          "Maior carga média diária",
          fmt(k.pico_gw),
          "GW",
          k.pico_data.split("-").reverse().join("/") + ", soma dos subsistemas",
        ),
    );

    if (v === null) {
      $("#manchete").text("");
      return;
    }
    $("#manchete").html(
      "Nos 12 meses até <b>" +
        k.ate +
        "</b>, a carga de energia somou <b>" +
        fmt(k.energia_twh) +
        " TWh</b>, " +
        (v >= 0 ? "alta" : "queda") +
        " de <b>" +
        fmt(Math.abs(v)) +
        "%</b> sobre o período anterior.",
    );
  });
}

function carregarGrafico() {
  $.getJSON("api/carga_mensal.php?" + Portal.qs(), function (d) {
    d.series.sort(function (a, b) {
      return ORDEM.indexOf(a.name) - ORDEM.indexOf(b.name);
    });
    if (grafico) {
      try {
        grafico.destroy();
      } catch (e) {}
    }
    $("#grafico").empty();
    grafico = Portal.desenhar("#grafico", {
      chart: { type: "area", stacked: true, height: 440 },
      series: d.series,
      colors: d.series.map(function (s) {
        return CORES[s.name];
      }),
      fill: { type: "solid", opacity: 1 },
      stroke: { curve: "straight", width: 0 },
      dataLabels: { enabled: false },
      xaxis: {
        categories: d.categorias.map(Portal.rotuloMes),
        tickAmount: 12,
        labels: { rotate: -45 },
      },
      yaxis: {
        labels: {
          formatter: function (v) {
            return fmt(v, 0);
          },
        },
      },
      tooltip: {
        shared: true,
        y: {
          formatter: function (v) {
            return v === null ? "—" : fmt(v) + " GWh";
          },
        },
      },
      legend: {
        position: "top",
        horizontalAlign: "left",
        markers: { radius: 2 },
      },
    });
  });
}

Portal.aoMudar(function () {
  carregarNumeros();
  carregarGrafico();
});
