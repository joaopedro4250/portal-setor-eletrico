// tema padrão dos gráficos (vale para todos os ApexCharts criados depois)
window.Apex = Object.assign(window.Apex || {}, {
  chart: {
    background: "transparent",
    foreColor: "#6B766E",
    fontFamily: 'Inter, "Segoe UI", system-ui, sans-serif',
    toolbar: { show: false },
  },
  grid: { borderColor: "#D9D6CB", strokeDashArray: 0 },
  tooltip: { theme: "light" },
  legend: { labels: { colors: "#16221B" } },
  xaxis: { axisBorder: { show: false }, axisTicks: { show: false } },
});

const Portal = (function () {
  const PADRAO = { sub: ["N", "NE", "S", "SE"], ini: 2020, fim: 2026 };
  const MESES = [
    "jan",
    "fev",
    "mar",
    "abr",
    "mai",
    "jun",
    "jul",
    "ago",
    "set",
    "out",
    "nov",
    "dez",
  ];
  const ouvintes = [];
  let filtros = lerSalvo();

  function lerSalvo() {
    try {
      const s = JSON.parse(sessionStorage.getItem("filtros_portal"));
      if (s) return Object.assign({}, PADRAO, s);
    } catch (e) {
      /* sem filtros salvos */
    }
    return Object.assign({}, PADRAO);
  }

  function qs() {
    return (
      "sub=" +
      filtros.sub.join(",") +
      "&ini=" +
      filtros.ini +
      "&fim=" +
      filtros.fim
    );
  }

  function pintarPainel() {
    $("#painelFiltros input[name=sub]").each(function () {
      this.checked = filtros.sub.includes(this.value);
    });
    $("#anoIni").val(filtros.ini);
    $("#anoFim").val(filtros.fim);
    $("#chipFiltros").text(
      (filtros.sub.length === 4
        ? "Todos os subsistemas"
        : filtros.sub.length + " subsistema(s)") +
        " · " +
        filtros.ini +
        "–" +
        filtros.fim,
    );
  }

  function abrir(aberto) {
    $("#painelFiltros")
      .toggleClass("aberto", aberto)
      .attr("aria-hidden", !aberto);
    $("#veu").toggleClass("aberto", aberto);
  }

  function notificar() {
    ouvintes.forEach(function (fn) {
      fn();
    });
  }

  function aplicar() {
    const sub = $("#painelFiltros input[name=sub]:checked")
      .map(function () {
        return this.value;
      })
      .get();
    let ini = parseInt($("#anoIni").val(), 10);
    let fim = parseInt($("#anoFim").val(), 10);
    if (sub.length === 0) {
      alert("Selecione ao menos um subsistema.");
      return;
    }
    if (ini > fim) {
      [ini, fim] = [fim, ini];
    }
    filtros = { sub: sub, ini: ini, fim: fim };
    try {
      sessionStorage.setItem("filtros_portal", JSON.stringify(filtros));
    } catch (e) {}
    pintarPainel();
    abrir(false);
    notificar();
  }

  function limpar() {
    filtros = Object.assign({}, PADRAO);
    try {
      sessionStorage.removeItem("filtros_portal");
    } catch (e) {}
    pintarPainel();
    abrir(false);
    notificar();
  }

  $(function () {
    pintarPainel();
    $("#btnFiltros").on("click", function () {
      abrir(true);
    });
    $("#veu").on("click", function () {
      abrir(false);
    });
    $("#btnAplicar").on("click", aplicar);
    $("#btnLimpar").on("click", limpar);
    $(document).on("keydown", function (e) {
      if (e.key === "Escape") abrir(false);
    });
  });

  return {
    qs: qs,
    // roda a função agora (quando a página carregar) e a cada vez que os filtros mudarem
    aoMudar: function (fn) {
      ouvintes.push(fn);
      $(fn);
    },
    ordem: ["Norte", "Nordeste", "Sul", "Sudeste/Centro-Oeste"],
    cores: {
      Norte: "#8CC4A3",
      Nordeste: "#E8892B",
      Sul: "#3B73A8",
      "Sudeste/Centro-Oeste": "#1F6F4A",
    },
    fmt: function (v, casas) {
      casas = casas === undefined ? 1 : casas;
      return v.toLocaleString("pt-BR", {
        minimumFractionDigits: casas,
        maximumFractionDigits: casas,
      });
    },
    // '2021-12' vira 'dez/21'
    rotuloMes: function (chave) {
      const p = chave.split("-");
      return MESES[parseInt(p[1], 10) - 1] + "/" + p[0].slice(2);
    },
    // cria o gráfico e, se algo falhar, mostra o erro dentro do bloco
    desenhar: function (seletor, opcoes) {
      const el = document.querySelector(seletor);
      const g = new ApexCharts(el, opcoes);
      function falhou(e) {
        el.innerHTML =
          '<p class="vazio">Erro ao desenhar o gráfico: ' + e.message + "</p>";
        console.error(e);
      }
      try {
        Promise.resolve(g.render()).catch(falhou);
      } catch (e) {
        falhou(e);
      }
      return g;
    },
  };
})();
