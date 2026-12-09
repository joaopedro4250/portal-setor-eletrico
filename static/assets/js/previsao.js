const CORES = Portal.cores;
const fmt = Portal.fmt;

const VERDE = "#1F6F4A";
const LARANJA = "#E8892B";
const TINTA = "#16221B";
const SUAVE = "#6B766E";
const LINHA = "#D9D6CB";
const PAPEL = "#F5F3EC";
const DESTAQUE = "#EDE9DB";
const TESTE = "#8A948D";
const COR_TOTAL = "#4A5A50";
const MESES_ABR = [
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

const METODOS = {
  ano_anterior: {
    curto: "ano anterior",
    longo: "repetir o mesmo mês do ano anterior",
  },
  ano_anterior_crescimento: {
    curto: "ano anterior + crescimento",
    longo:
      "mesmo mês do ano anterior ajustado pelo crescimento dos últimos 12 meses",
  },
  tendencia_sazonal: {
    curto: "tendência + sazonalidade",
    longo: "regressão com tendência linear e sazonalidade mensal",
  },
  ets_aditivo: {
    curto: "ETS aditivo",
    longo: "suavização exponencial com sazonalidade aditiva e sem tendência",
  },
  ets_aditivo_amortecido: {
    curto: "ETS aditivo amortecido",
    longo:
      "suavização exponencial com tendência amortecida e sazonalidade aditiva",
  },
  ets_multiplicativo: {
    curto: "ETS multiplicativo",
    longo:
      "suavização exponencial com sazonalidade multiplicativa e sem tendência",
  },
  ets_multiplicativo_amortecido: {
    curto: "ETS mult. amortecido",
    longo:
      "suavização exponencial com tendência amortecida e sazonalidade multiplicativa",
  },
};

let ultimo = null;
let redesenhos = [];
let temporizador = null;

/* ---------- utilitários ---------- */

function sinal(v) {
  return v >= 0 ? "+" : "−";
}
function r1(v) {
  return Math.round(v * 10) / 10;
}
function media(v) {
  return (
    v.reduce(function (a, b) {
      return a + b;
    }, 0) / v.length
  );
}
function dataBR(s) {
  return s ? String(s).split(" ")[0].split("-").reverse().join("/") : "";
}
function esc(t) {
  return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");
}

function somar(arr, de, ate) {
  let t = 0;
  for (let i = de; i < ate; i++) {
    t += arr[i] || 0;
  }
  return t;
}

function tag(nome, attrs, interno) {
  let a = "";
  for (const k in attrs) {
    if (attrs[k] !== null && attrs[k] !== undefined) {
      a += " " + k + '="' + attrs[k] + '"';
    }
  }
  return interno === undefined
    ? "<" + nome + a + "/>"
    : "<" + nome + a + ">" + interno + "</" + nome + ">";
}

function envolver(W, H, interno) {
  return tag(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      width: W,
      height: H,
      viewBox: "0 0 " + W + " " + H,
    },
    interno,
  );
}

// escala com valores "redondos" no eixo
function escala(min, max, alvo) {
  if (!(max > min)) {
    max = min + 1;
  }
  const bruto = (max - min) / alvo;
  const mag = Math.pow(10, Math.floor(Math.log10(bruto)));
  const f = bruto / mag;
  const passo = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag;
  const ini = Math.floor(min / passo) * passo;
  const fim = Math.ceil(max / passo) * passo;
  const ticks = [];
  for (let v = ini; v <= fim + passo / 2; v += passo) {
    ticks.push(Math.round(v * 1e6) / 1e6);
  }
  return { min: ini, max: fim, ticks: ticks };
}

// pontos [x, y] ou null; o null interrompe a linha
function caminho(pontos) {
  let d = "";
  let aberto = false;
  pontos.forEach(function (p) {
    if (!p) {
      aberto = false;
      return;
    }
    d += (aberto ? "L" : "M") + r1(p[0]) + " " + r1(p[1]);
    aberto = true;
  });
  return d;
}

function mostrar(el, sim) {
  if (el) {
    el.style.display = sim ? "" : "none";
  }
}
function atributos(el, attrs) {
  if (!el) {
    return;
  }
  for (const k in attrs) {
    el.setAttribute(k, attrs[k]);
  }
}

function posicionarTip(tip, xi, W, topo) {
  tip.style.opacity = 1;
  const tw = tip.offsetWidth;
  tip.style.left =
    (xi + 14 + tw > W ? Math.max(0, xi - tw - 14) : xi + 14) + "px";
  tip.style.top = topo + "px";
}

function nomeMetodo(id, tipo) {
  return METODOS[id] ? METODOS[id][tipo] : id;
}

function corDe(s) {
  return s.id === "TOTAL" ? COR_TOTAL : CORES[s.nome];
}

/* ---------- 1) leque: real, teste, previsão e faixa de 80% ---------- */

function svgFan(s, meses, W, H) {
  const m = { l: 64, r: 70, t: 30, b: 34 };
  const n = meses.length;
  let iUlt = -1;
  s.real.forEach(function (v, i) {
    if (v !== null) {
      iUlt = i;
    }
  });
  const fut = [];
  s.futuro.forEach(function (v, i) {
    if (v !== null) {
      fut.push(i);
    }
  });
  if (iUlt < 0 || !fut.length) {
    return null;
  }

  const todos = []
    .concat(s.real, s.teste, s.futuro, s.inf, s.sup)
    .filter(function (v) {
      return v !== null;
    });
  const sc = escala(
    Math.min.apply(null, todos),
    Math.max.apply(null, todos),
    5,
  );
  const pw = W - m.l - m.r;
  const ph = H - m.t - m.b;
  const x = function (i) {
    return m.l + (pw * i) / (n - 1);
  };
  const y = function (v) {
    return m.t + ph * (1 - (v - sc.min) / (sc.max - sc.min));
  };
  const pt = function (arr) {
    return arr.map(function (v, i) {
      return v === null ? null : [x(i), y(v)];
    });
  };

  let g = "";
  sc.ticks.forEach(function (t) {
    g += tag("line", {
      x1: m.l,
      x2: W - m.r,
      y1: r1(y(t)),
      y2: r1(y(t)),
      stroke: LINHA,
      "stroke-width": 1,
    });
    g += tag(
      "text",
      { x: m.l - 10, y: r1(y(t)) + 4, "text-anchor": "end" },
      fmt(t, 0),
    );
  });
  meses.forEach(function (c, i) {
    if (c.slice(5) === "01") {
      g += tag(
        "text",
        { x: r1(x(i)), y: H - 10, "text-anchor": "middle" },
        Portal.rotuloMes(c),
      );
    }
  });

  // divisória entre o que é dado e o que é previsão
  const xu = x(iUlt);
  g += tag("line", {
    x1: r1(xu),
    x2: r1(xu),
    y1: m.t - 8,
    y2: H - m.b,
    stroke: TINTA,
    "stroke-width": 1,
    "stroke-dasharray": "3 3",
  });
  g += tag(
    "text",
    { x: r1(xu) - 8, y: 12, "text-anchor": "end" },
    "dados reais até " + Portal.rotuloMes(meses[iUlt]),
  );
  g += tag(
    "text",
    {
      x: r1(xu) + 8,
      y: 12,
      "text-anchor": "start",
      style: "fill:" + LARANJA + ";font-weight:600",
    },
    "previsão",
  );

  // faixa de 80% em forma de leque, nascendo no último dado real
  const ancora = [x(iUlt), y(s.real[iUlt])];
  const sup = [ancora].concat(
    fut.map(function (i) {
      return [x(i), y(s.sup[i])];
    }),
  );
  const inf = [ancora]
    .concat(
      fut.map(function (i) {
        return [x(i), y(s.inf[i])];
      }),
    )
    .reverse();
  g += tag("polygon", {
    points: sup
      .concat(inf)
      .map(function (p) {
        return r1(p[0]) + "," + r1(p[1]);
      })
      .join(" "),
    fill: LARANJA,
    "fill-opacity": 0.2,
  });

  g += tag("path", {
    d: caminho(pt(s.teste)),
    fill: "none",
    stroke: TESTE,
    "stroke-width": 1.8,
    "stroke-dasharray": "5 4",
  });
  g += tag("path", {
    d: caminho(pt(s.real)),
    fill: "none",
    stroke: VERDE,
    "stroke-width": 2.2,
    "stroke-linejoin": "round",
  });
  g += tag("path", {
    d: caminho(
      [ancora].concat(
        fut.map(function (i) {
          return [x(i), y(s.futuro[i])];
        }),
      ),
    ),
    fill: "none",
    stroke: LARANJA,
    "stroke-width": 2.8,
    "stroke-linejoin": "round",
  });

  const iF = fut[fut.length - 1];
  g += tag("circle", {
    cx: r1(xu),
    cy: r1(y(s.real[iUlt])),
    r: 4,
    fill: VERDE,
  });
  g += tag("circle", {
    cx: r1(x(iF)),
    cy: r1(y(s.futuro[iF])),
    r: 4,
    fill: LARANJA,
  });
  g += tag(
    "text",
    {
      x: r1(x(iF)) + 10,
      y: r1(y(s.futuro[iF])) + 4,
      style: "fill:" + LARANJA + ";font-weight:600",
    },
    fmt(s.futuro[iF], 0),
  );

  // camada de interação
  g += tag("line", {
    class: "guia",
    x1: 0,
    x2: 0,
    y1: m.t,
    y2: H - m.b,
    stroke: TINTA,
    "stroke-width": 1,
    style: "display:none",
  });
  g += tag("circle", {
    class: "dot-real",
    r: 4.5,
    fill: PAPEL,
    stroke: VERDE,
    "stroke-width": 2,
    style: "display:none",
  });
  g += tag("circle", {
    class: "dot-teste",
    r: 4,
    fill: PAPEL,
    stroke: TESTE,
    "stroke-width": 2,
    style: "display:none",
  });
  g += tag("circle", {
    class: "dot-fut",
    r: 4.5,
    fill: PAPEL,
    stroke: LARANJA,
    "stroke-width": 2,
    style: "display:none",
  });
  g += tag("rect", {
    class: "hov",
    x: m.l,
    y: m.t,
    width: pw,
    height: ph,
    fill: "transparent",
  });

  return { svg: envolver(W, H, g), W: W, H: H, m: m, n: n, pw: pw, x: x, y: y };
}

function dicaFan(s, meses, i) {
  const t = ["<b>" + Portal.rotuloMes(meses[i]) + "</b>"];
  if (s.real[i] !== null) {
    t.push("Real: " + fmt(s.real[i]) + " GWh");
  }
  if (s.teste[i] !== null) {
    t.push("Previsto no teste: " + fmt(s.teste[i]) + " GWh");
  }
  if (s.futuro[i] !== null) {
    t.push("Previsão: <b>" + fmt(s.futuro[i]) + " GWh</b>");
    t.push("Faixa de 80%: " + fmt(s.inf[i], 0) + " a " + fmt(s.sup[i], 0));
    const ant = i >= 12 ? s.real[i - 12] : null;
    if (ant) {
      const v = (s.futuro[i] / ant - 1) * 100;
      t.push(
        sinal(v) +
          fmt(Math.abs(v)) +
          "% sobre " +
          Portal.rotuloMes(meses[i - 12]),
      );
    }
  }
  return t.join("<br>");
}

function ligarFan(raiz, s, meses, geo) {
  const svg = raiz.querySelector("svg");
  const tip = raiz.querySelector(".tip");
  const guia = raiz.querySelector(".guia");
  const dr = raiz.querySelector(".dot-real");
  const dt = raiz.querySelector(".dot-teste");
  const df = raiz.querySelector(".dot-fut");
  const alvo = raiz.querySelector(".hov");

  function ponto(el, v, xi) {
    if (v === null) {
      mostrar(el, false);
      return;
    }
    atributos(el, { cx: xi, cy: geo.y(v) });
    mostrar(el, true);
  }

  alvo.addEventListener("mousemove", function (ev) {
    const box = svg.getBoundingClientRect();
    const px = (ev.clientX - box.left) * (geo.W / box.width);
    const i = Math.max(
      0,
      Math.min(geo.n - 1, Math.round(((px - geo.m.l) / geo.pw) * (geo.n - 1))),
    );
    const xi = geo.x(i);
    atributos(guia, { x1: xi, x2: xi });
    mostrar(guia, true);
    ponto(dr, s.real[i], xi);
    ponto(dt, s.teste[i], xi);
    ponto(df, s.futuro[i], xi);
    tip.innerHTML = dicaFan(s, meses, i);
    posicionarTip(tip, xi, geo.W, geo.m.t + 8);
  });
  alvo.addEventListener("mouseleave", function () {
    [guia, dr, dt, df].forEach(function (e) {
      mostrar(e, false);
    });
    tip.style.opacity = 0;
  });
}

function montarFan(raiz, s, meses) {
  const desenhar = function () {
    const el = document.querySelector(raiz);
    if (!el) {
      return;
    }
    const geo = svgFan(s, meses, Math.max(480, el.clientWidth), 400);
    if (!geo) {
      el.innerHTML = '<p class="vazio">Sem previsão para esta série.</p>';
      return;
    }
    el.innerHTML =
      '<div class="grafico-svg">' + geo.svg + '<div class="tip"></div></div>';
    ligarFan(el, s, meses, geo);
  };
  redesenhos.push(desenhar);
  desenhar();
}

/* ---------- 2) faixas mensais: um intervalo por mês ---------- */

function svgFaixas(s, meses, W, H, cor) {
  const idx = [];
  s.futuro.forEach(function (v, i) {
    if (v !== null) {
      idx.push(i);
    }
  });
  if (!idx.length) {
    return null;
  }
  const k = idx.length;
  const m = { l: 52, r: 6, t: 10, b: 40 };
  const anterior = idx.map(function (i) {
    return i >= 12 ? s.real[i - 12] : null;
  });
  const todos = idx
    .map(function (i) {
      return s.inf[i];
    })
    .concat(
      idx.map(function (i) {
        return s.sup[i];
      }),
    )
    .concat(
      anterior.filter(function (v) {
        return v !== null;
      }),
    );
  const sc = escala(
    Math.min.apply(null, todos),
    Math.max.apply(null, todos),
    3,
  );
  const pw = W - m.l - m.r;
  const ph = H - m.t - m.b;
  const cw = pw / k;
  const x = function (j) {
    return m.l + cw * (j + 0.5);
  };
  const y = function (v) {
    return m.t + ph * (1 - (v - sc.min) / (sc.max - sc.min));
  };
  const larg = Math.max(6, Math.min(14, cw * 0.5));

  let g = tag("rect", {
    class: "col",
    x: 0,
    y: m.t,
    width: r1(cw),
    height: ph,
    fill: DESTAQUE,
    style: "display:none",
  });
  sc.ticks.forEach(function (t) {
    g += tag("line", {
      x1: m.l,
      x2: W - m.r,
      y1: r1(y(t)),
      y2: r1(y(t)),
      stroke: LINHA,
      "stroke-width": 1,
    });
    g += tag(
      "text",
      {
        x: m.l - 8,
        y: r1(y(t)) + 4,
        "text-anchor": "end",
        style: "font-size:11px",
      },
      fmt(t, 0),
    );
  });

  idx.forEach(function (i, j) {
    const mes = meses[i].slice(5);
    if (!(cw < 20 && j % 2)) {
      g += tag(
        "text",
        {
          x: r1(x(j)),
          y: H - 24,
          "text-anchor": "middle",
          style: "font-size:11px",
        },
        MESES_ABR[parseInt(mes, 10) - 1],
      );
    }
    if (j === 0 || mes === "01") {
      g += tag(
        "text",
        {
          x: r1(x(j)),
          y: H - 9,
          "text-anchor": "middle",
          style: "font-size:11px;font-weight:600",
        },
        meses[i].slice(0, 4),
      );
    }
    const topoBarra = y(s.sup[i]);
    g += tag("rect", {
      x: r1(x(j) - larg / 2),
      y: r1(topoBarra),
      width: r1(larg),
      height: r1(Math.max(2, y(s.inf[i]) - topoBarra)),
      rx: 2,
      fill: cor,
      "fill-opacity": 0.3,
    });
    g += tag("line", {
      x1: r1(x(j) - larg / 2 - 3),
      x2: r1(x(j) + larg / 2 + 3),
      y1: r1(y(s.futuro[i])),
      y2: r1(y(s.futuro[i])),
      stroke: cor,
      "stroke-width": 3,
      "stroke-linecap": "round",
    });
    if (anterior[j] !== null) {
      g += tag("circle", {
        cx: r1(x(j)),
        cy: r1(y(anterior[j])),
        r: 3.4,
        fill: PAPEL,
        stroke: TINTA,
        "stroke-width": 1.4,
      });
    }
  });

  g += tag("rect", {
    class: "hov",
    x: m.l,
    y: m.t,
    width: pw,
    height: ph,
    fill: "transparent",
  });
  return {
    svg: envolver(W, H, g),
    W: W,
    H: H,
    m: m,
    cw: cw,
    k: k,
    idx: idx,
    anterior: anterior,
  };
}

function dicaFaixa(s, meses, i, ant) {
  const t = [
    "<b>" + Portal.rotuloMes(meses[i]) + "</b>",
    "Previsão: <b>" + fmt(s.futuro[i]) + " GWh</b>",
    "Faixa de 80%: " + fmt(s.inf[i], 0) + " a " + fmt(s.sup[i], 0),
  ];
  if (ant) {
    const v = (s.futuro[i] / ant - 1) * 100;
    t.push(Portal.rotuloMes(meses[i - 12]) + ": " + fmt(ant) + " GWh");
    t.push(sinal(v) + fmt(Math.abs(v)) + "% sobre o mesmo mês do ano anterior");
  }
  return t.join("<br>");
}

function montarFaixas(raiz, s, meses, cor) {
  const desenhar = function () {
    const el = document.querySelector(raiz);
    if (!el) {
      return;
    }
    const geo = svgFaixas(s, meses, Math.max(260, el.clientWidth), 230, cor);
    if (!geo) {
      el.innerHTML = '<p class="vazio">Sem previsão para esta série.</p>';
      return;
    }
    el.innerHTML =
      '<div class="grafico-svg">' + geo.svg + '<div class="tip"></div></div>';

    const svg = el.querySelector("svg");
    const tip = el.querySelector(".tip");
    const col = el.querySelector(".col");
    el.querySelector(".hov").addEventListener("mousemove", function (ev) {
      const box = svg.getBoundingClientRect();
      const px = (ev.clientX - box.left) * (geo.W / box.width);
      const j = Math.max(
        0,
        Math.min(geo.k - 1, Math.floor((px - geo.m.l) / geo.cw)),
      );
      atributos(col, { x: geo.m.l + geo.cw * j });
      mostrar(col, true);
      tip.innerHTML = dicaFaixa(s, meses, geo.idx[j], geo.anterior[j]);
      posicionarTip(tip, geo.m.l + geo.cw * (j + 0.5), geo.W, geo.m.t + 6);
    });
    el.querySelector(".hov").addEventListener("mouseleave", function () {
      mostrar(col, false);
      tip.style.opacity = 0;
    });
  };
  redesenhos.push(desenhar);
  desenhar();
}

/* ---------- 3) halteres: erro do método escolhido contra a base ---------- */

function svgHalteres(ms, W) {
  const L = 190;
  const R = 270;
  const topo = 34;
  const alt = 52;
  const H = topo + ms.length * alt + 10;
  const maximo = Math.max.apply(
    null,
    ms
      .map(function (m) {
        return Math.max(m.mape_modelo, m.mape_baseline);
      })
      .concat([1]),
  );
  const passo = maximo <= 10 ? 2 : 5;
  const limite = Math.ceil(maximo / passo) * passo;
  const x = function (v) {
    return L + ((W - L - R) * v) / limite;
  };

  let g = "";
  for (let t = 0; t <= limite; t += passo) {
    g += tag("line", {
      x1: r1(x(t)),
      x2: r1(x(t)),
      y1: topo - 6,
      y2: H - 8,
      stroke: LINHA,
      "stroke-width": 1,
    });
    g += tag("text", { x: r1(x(t)), y: 16, "text-anchor": "middle" }, t + "%");
  }
  g += tag("text", { x: 0, y: 16 }, "Região");
  g += tag("text", { x: W - R + 24, y: 16 }, "Quem erra menos");

  ms.forEach(function (m, i) {
    const cy = topo + alt * i + alt / 2;
    const cor = m.id === "TOTAL" ? COR_TOTAL : CORES[m.nome];
    const dif = Math.abs(m.mape_baseline - m.mape_modelo);
    const empate = dif < 0.05;
    const ganha = !empate && m.mape_modelo < m.mape_baseline;
    const corV = empate ? SUAVE : ganha ? VERDE : LARANJA;
    const xm = x(m.mape_modelo);
    const xb = x(m.mape_baseline);

    if (i > 0) {
      g += tag("line", {
        x1: 0,
        x2: W,
        y1: topo + alt * i,
        y2: topo + alt * i,
        stroke: LINHA,
        "stroke-width": 1,
      });
    }
    g += tag("rect", {
      x: 0,
      y: cy - 5,
      width: 10,
      height: 10,
      rx: 2,
      fill: cor,
    });
    g += tag(
      "text",
      {
        x: 20,
        y: cy - 1,
        style: "fill:" + TINTA + ";font-size:14px;font-weight:500",
      },
      esc(m.nome),
    );
    g += tag(
      "text",
      { x: 20, y: cy + 14, style: "font-size:11px" },
      esc(nomeMetodo(m.metodo, "curto")),
    );

    g += tag("line", {
      x1: r1(xm),
      x2: r1(xb),
      y1: cy,
      y2: cy,
      stroke: corV,
      "stroke-width": 4,
      "stroke-opacity": 0.45,
      "stroke-linecap": "round",
    });
    g += tag("circle", {
      cx: r1(xb),
      cy: cy,
      r: 6,
      fill: PAPEL,
      stroke: TINTA,
      "stroke-width": 2,
    });
    g += tag("circle", { cx: r1(xm), cy: cy, r: 6.5, fill: corV });
    g += tag(
      "text",
      {
        x: r1(xm),
        y: cy - 12,
        "text-anchor": "middle",
        style: "fill:" + corV + ";font-weight:600;font-size:11.5px",
      },
      fmt(m.mape_modelo) + "%",
    );
    g += tag(
      "text",
      {
        x: r1(xb),
        y: cy + 22,
        "text-anchor": "middle",
        style: "font-size:11.5px",
      },
      fmt(m.mape_baseline) + "%",
    );

    g += tag(
      "text",
      {
        x: W - R + 24,
        y: cy - 2,
        style: "fill:" + corV + ";font-weight:600;font-size:13px",
      },
      empate
        ? "empate com a base"
        : (ganha ? "método escolhido" : "base") +
            " erra " +
            fmt(dif) +
            " p.p. menos",
    );
    g += tag(
      "text",
      { x: W - R + 24, y: cy + 15, style: "font-size:12px" },
      "escolhido " +
        fmt(m.mape_modelo) +
        "% · base " +
        fmt(m.mape_baseline) +
        "%",
    );
  });
  return envolver(W, H, g);
}

function montarHalteres(raiz, ms) {
  const desenhar = function () {
    const el = document.querySelector(raiz);
    if (!el) {
      return;
    }
    el.innerHTML =
      '<div class="grafico-svg">' +
      svgHalteres(ms, Math.max(760, el.clientWidth)) +
      "</div>";
  };
  redesenhos.push(desenhar);
  desenhar();
}

/* ---------- blocos da página ---------- */

function limparTudo() {
  redesenhos = [];
  $(
    "#gTotal, #multiplos, #numeros, #erros, #metodo, #manchete, #leitura",
  ).empty();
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

function numeros(d) {
  const r = d.resumo;
  const v = r.var_pct;
  const total = d.metricas.filter(function (m) {
    return m.id === "TOTAL";
  })[0];
  let mape, base, rotulo;
  if (total) {
    mape = total.mape_modelo;
    base = total.mape_baseline;
    rotulo = "Erro médio no teste (total do sistema)";
  } else {
    mape = media(
      d.metricas.map(function (m) {
        return m.mape_modelo;
      }),
    );
    base = media(
      d.metricas.map(function (m) {
        return m.mape_baseline;
      }),
    );
    rotulo = "Erro médio no teste (regiões selecionadas)";
  }
  const de = Portal.rotuloMes(r.de);
  const ate = Portal.rotuloMes(r.ate);
  const txtVar = v === null ? "—" : sinal(v) + fmt(Math.abs(v)) + "%";

  $("#numeros").html(
    numero("Projeção de " + de + " a " + ate, fmt(r.prox_twh), "TWh", "") +
      numero(
        "Variação sobre os 12 meses anteriores",
        txtVar,
        "",
        "anteriores: " + fmt(r.ult_twh) + " TWh",
      ) +
      numero(
        rotulo,
        fmt(mape) + "%",
        "",
        "repetir o mesmo mês do ano anterior erra " + fmt(base) + "%",
      ),
  );

  $("#manchete").html(
    "Entre <b>" +
      de +
      "</b> e <b>" +
      ate +
      "</b>, o modelo projeta <b>" +
      fmt(r.prox_twh) +
      " TWh</b>" +
      (v === null
        ? ""
        : ", " +
          (v >= 0 ? "alta" : "queda") +
          " de <b>" +
          fmt(Math.abs(v)) +
          "%</b> sobre os 12 meses anteriores") +
      ". No teste com os últimos 12 meses conhecidos, o erro médio foi de <b>" +
      fmt(mape) +
      "%</b>.",
  );
}

function totalGrafico(d) {
  const s = d.series.filter(function (x) {
    return x.id === "TOTAL";
  })[0];
  if (!s) {
    $("#gTotal").html(
      '<p class="vazio">Marque os quatro subsistemas no filtro para ver o total do sistema.</p>',
    );
    return;
  }
  montarFan("#gTotal", s, d.meses);
}

function regioes(d) {
  const lista = d.series.filter(function (x) {
    return x.id !== "TOTAL";
  });
  const n = d.meses.length;
  $("#multiplos").html(
    lista
      .map(function (s, i) {
        const prox = somar(s.futuro, n - 12, n);
        const ult = somar(s.real, n - 24, n - 12);
        const v = ult ? (prox / ult - 1) * 100 : null;
        const txt =
          fmt(prox / 1000) +
          " TWh nos próximos 12 meses" +
          (v === null
            ? ""
            : " · " + sinal(v) + fmt(Math.abs(v)) + "% sobre os 12 anteriores");
        return (
          '<div class="multiplo"><h3><i class="amostra" style="background:' +
          corDe(s) +
          '"></i>' +
          esc(s.nome) +
          '</h3><p class="faixa">' +
          txt +
          '</p><div id="pr' +
          i +
          '"></div></div>'
        );
      })
      .join(""),
  );

  lista.forEach(function (s, i) {
    seguro("#pr" + i, function () {
      montarFaixas("#pr" + i, s, d.meses, corDe(s));
    });
  });
}

function erros(d) {
  const total = d.metricas.length;
  const ganha = d.metricas.filter(function (m) {
    return m.mape_modelo < m.mape_baseline - 0.05;
  }).length;
  const empate = d.metricas.filter(function (m) {
    return Math.abs(m.mape_modelo - m.mape_baseline) <= 0.05;
  }).length;
  $("#leitura").html(
    "No teste dos últimos 12 meses, o método escolhido erra menos que repetir o ano anterior em <b>" +
      ganha +
      " de " +
      total +
      "</b> séries" +
      (empate ? " e empata em " + empate : "") +
      "." +
      (ganha + empate < total
        ? " Onde a base ganhou, trate a previsão como ordem de grandeza."
        : ""),
  );
  montarHalteres("#erros", d.metricas);
}

function metodo(d) {
  const ms = d.metricas;
  const janelas = ms.length ? ms[0].janelas : 0;
  const lista = ms
    .map(function (m) {
      return "<b>" + esc(m.nome) + "</b>: " + nomeMetodo(m.metodo, "longo");
    })
    .join("; ");
  const perdeu = ms.filter(function (m) {
    return m.mape_modelo > m.mape_baseline + 0.05;
  }).length;
  const cobs = ms
    .filter(function (m) {
      return m.cobertura !== null && m.cobertura !== undefined;
    })
    .map(function (m) {
      return m.cobertura;
    });

  $("#metodo").html(
    "Para cada região e para o total, o método foi escolhido entre sete candidatos, pelo erro em <b>" +
      janelas +
      " janelas de validação</b> que terminam antes dos últimos 12 meses. O método escolhido foi então testado nesses últimos 12 meses, " +
      "que ficaram de fora da escolha, e comparado com a base simples, que repete o mesmo mês do ano anterior. " +
      "Métodos escolhidos: " +
      lista +
      ". " +
      "Treinado com os meses completos de <b>" +
      Portal.rotuloMes(d.treino.inicio) +
      "</b> a <b>" +
      Portal.rotuloMes(d.treino.fim) +
      "</b>; 2020 ficou de fora porque a pandemia distorce o padrão sazonal. " +
      "A faixa tem nível de 80%: sua largura vem dos erros de validação" +
      (cobs.length
        ? ", e no teste ela cobriu em média <b>" +
          fmt(media(cobs), 0) +
          "%</b> dos meses"
        : "") +
      ". " +
      "Com poucos meses de histórico, isso é só uma referência, e a faixa pode ficar estreita demais. " +
      (perdeu
        ? "Em " +
          perdeu +
          " de " +
          ms.length +
          " séries a base simples ainda teve erro menor no teste; nesses casos a projeção serve como ordem de grandeza. "
        : "") +
      "É uma projeção estatística da própria série. Não considera clima, economia, mudanças de tarifa nem eventos como apagões. " +
      "O total é modelado à parte, por isso não é exatamente a soma das regiões. Dados do ONS (Carga de Energia Diária). Gerado em " +
      dataBR(d.gerado_em) +
      ".",
  );
}

function baixarExcel() {
  if (!ultimo) {
    return;
  }
  if (typeof XLSX === "undefined") {
    alert("A biblioteca de Excel não carregou (precisa de internet).");
    return;
  }

  const tipos = { teste: "Teste (últimos 12 meses)", futuro: "Previsão" };
  const linhas = ultimo.linhas.map(function (l) {
    return {
      Região: l.regiao,
      Mês: l.mes.split("-").reverse().join("/"),
      Tipo: tipos[l.tipo],
      "Previsto (GWh)": l.previsto,
      "Limite inferior 80% (GWh)": l.inf80,
      "Limite superior 80% (GWh)": l.sup80,
      "Linha de base (GWh)": l.baseline,
      "Real (GWh)": l.real,
    };
  });
  const errosXls = ultimo.metricas.map(function (m) {
    return {
      Região: m.nome,
      "Método escolhido": nomeMetodo(m.metodo, "longo"),
      "Erro do método escolhido (%)": m.mape_modelo,
      "Erro da base (%)": m.mape_baseline,
      "Erro médio absoluto do modelo (GWh)": m.mae_modelo,
      "Erro médio absoluto da base (GWh)": m.mae_baseline,
      "Meses do teste dentro da faixa de 80% (%)": m.cobertura,
    };
  });
  const sobre = XLSX.utils.aoa_to_sheet([
    ["Portal do Setor Elétrico · Previsão de energia mensal"],
    ["Fonte: ONS, Carga de Energia Diária"],
    [
      "Treino: " +
        dataBR(ultimo.treino.inicio) +
        " a " +
        dataBR(ultimo.treino.fim),
    ],
    [
      "Método escolhido por série em janelas de validação (ver aba Erros); faixa de 80%",
    ],
    ["Linha de base: repetir o mesmo mês do ano anterior"],
    ["Gerado em: " + dataBR(ultimo.gerado_em)],
  ]);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(linhas),
    "Previsão",
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(errosXls), "Erros");
  XLSX.utils.book_append_sheet(wb, sobre, "Sobre");
  XLSX.writeFile(wb, "previsao_carga.xlsx");
}

function carregar() {
  $.getJSON("api/previsao.php?" + Portal.qs())
    .done(function (d) {
      limparTudo();
      if (d.vazio) {
        ultimo = null;
        $("#gTotal").html(
          '<p class="vazio">Ainda não há previsão gravada. Rode o notebook de previsão e recarregue a página.</p>',
        );
        return;
      }
      ultimo = d;
      seguro("#numeros", function () {
        numeros(d);
      });
      seguro("#gTotal", function () {
        totalGrafico(d);
      });
      seguro("#multiplos", function () {
        regioes(d);
      });
      seguro("#erros", function () {
        erros(d);
      });
      seguro("#metodo", function () {
        metodo(d);
      });
    })
    .fail(function () {
      limparTudo();
      ultimo = null;
      $("#gTotal").html(
        '<p class="vazio">Não foi possível carregar a previsão. Confira se as tabelas foram criadas e se o notebook rodou (veja o console, F12).</p>',
      );
    });
}

$(function () {
  $("#btnExcelPrev").on("click", baixarExcel);
});

// redesenha os gráficos quando a janela muda de tamanho
$(window).on("resize", function () {
  clearTimeout(temporizador);
  temporizador = setTimeout(function () {
    redesenhos.forEach(function (f) {
      f();
    });
  }, 180);
});

Portal.aoMudar(carregar);
