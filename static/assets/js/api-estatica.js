// Versão estática do portal.
// Responde no lugar de api/*.php: cada função abaixo repete a consulta SQL e a montagem do JSON
// do arquivo PHP de mesmo nome, só que em cima de data/dados.json (exportado do banco).
(function () {
  const SUBSISTEMAS = ["N", "NE", "S", "SE"];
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
  const MESES_EXT = [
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
  const ORDEM_DOW = [2, 3, 4, 5, 6, 7, 1]; // segunda a domingo, no padrão DAYOFWEEK do MySQL
  const NOMES_DOW = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

  let base = null;
  let carregando = null;

  /* ---------- utilitários ---------- */

  // arredonda como o round() do PHP (metade para longe do zero, sobre a representação decimal)
  function arred(v, casas) {
    if (v === null || v === undefined || !isFinite(v)) {
      return v;
    }
    const sinal = v < 0 ? -1 : 1;
    const a = Math.abs(v);
    if (String(a).indexOf("e") !== -1) {
      return (
        (sinal * Math.round(a * Math.pow(10, casas))) / Math.pow(10, casas)
      );
    }
    return sinal * Number(Math.round(Number(a + "e" + casas)) + "e-" + casas);
  }

  function zeros(n, t) {
    return String(n).padStart(t, "0");
  }
  function diasNoMes(ano, mes) {
    return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  }
  function inicial(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function soma(arr) {
    return arr.reduce(function (a, b) {
      return a + b;
    }, 0);
  }
  function unicos(arr) {
    return arr.filter(function (v, i) {
      return arr.indexOf(v) === i;
    });
  }

  function inteiro(v, padrao) {
    if (v === undefined || v === null) {
      return padrao;
    }
    const n = parseInt(v, 10);
    return isNaN(n) ? 0 : n;
  }

  // igual a config/filtros.php
  function filtros(q) {
    let sub = unicos(
      String(q.sub === undefined ? "" : q.sub)
        .split(",")
        .filter(function (s) {
          return SUBSISTEMAS.indexOf(s) !== -1;
        }),
    );
    if (!sub.length) {
      sub = SUBSISTEMAS.slice();
    }
    let ini = Math.max(2000, Math.min(2100, inteiro(q.ini, 2020)));
    let fim = Math.max(2000, Math.min(2100, inteiro(q.fim, 2026)));
    if (ini > fim) {
      const t = ini;
      ini = fim;
      fim = t;
    }
    return { sub: sub, ini: ini, fim: fim };
  }

  function parseQuery(s) {
    const q = {};
    new URLSearchParams(s).forEach(function (v, k) {
      q[k] = v;
    });
    return q;
  }

  function preparar(j) {
    const mensal = j.mensal.map(function (r) {
      return {
        ano: r[0],
        mes: r[1],
        sid: r[2],
        energia: r[3],
        carga: r[4],
        dias: r[5],
        completo: r[5] === diasNoMes(r[0], r[1]),
        n: r[0] * 12 + r[1],
      };
    });
    const idx = {};
    mensal.forEach(function (r) {
      idx[r.sid + "|" + r.ano + "|" + r.mes] = r;
    });
    return {
      nomes: j.nomes,
      diario: j.diario,
      mensal: mensal,
      idx: idx,
      prevMensal: j.previsao_mensal || [],
      prevMetricas: j.previsao_metricas || [],
    };
  }

  function mesesCompletos(f) {
    return base.mensal.filter(function (r) {
      return r.completo && f.sub.indexOf(r.sid) !== -1;
    });
  }

  /* ---------- api/carga_mensal.php ---------- */

  function cargaMensal(q) {
    const f = filtros(q);
    const linhas = mesesCompletos(f)
      .filter(function (r) {
        return r.ano >= f.ini && r.ano <= f.fim;
      })
      .sort(function (a, b) {
        return a.n - b.n || (a.sid < b.sid ? -1 : a.sid > b.sid ? 1 : 0);
      });

    const categorias = [];
    const vistos = {};
    const series = {};
    const ordem = [];
    linhas.forEach(function (r) {
      const chave = zeros(r.ano, 4) + "-" + zeros(r.mes, 2);
      if (!vistos[chave]) {
        vistos[chave] = true;
        categorias.push(chave);
      }
      const nome = base.nomes[r.sid];
      if (!series[nome]) {
        series[nome] = {};
        ordem.push(nome);
      }
      series[nome][chave] = arred(r.energia / 1000, 1);
    });
    return {
      categorias: categorias,
      series: ordem.map(function (nome) {
        return {
          name: nome,
          data: categorias.map(function (m) {
            return series[nome][m] !== undefined ? series[nome][m] : null;
          }),
        };
      }),
    };
  }

  /* ---------- api/kpis.php ---------- */

  function kpis(q) {
    const f = filtros(q);
    const porN = {};
    mesesCompletos(f).forEach(function (r) {
      porN[r.n] = (porN[r.n] || 0) + r.energia;
    });
    const ns = Object.keys(porN).map(Number);
    const nMax = ns.length ? Math.max.apply(null, ns) : 0;
    let atual = 0;
    let anterior = 0;
    ns.forEach(function (n) {
      if (n > nMax - 12) {
        atual += porN[n];
      } else if (n > nMax - 24) {
        anterior += porN[n];
      }
    });
    const anoRef = Math.floor((nMax - 1) / 12);
    const mesRef = nMax - anoRef * 12;

    // maior carga média diária do conjunto (soma dos subsistemas selecionados), em qualquer dia
    const d = base.diario;
    let data = null;
    let pico = 0;
    for (let i = 0; i < d.datas.length; i++) {
      let s = 0;
      let algum = false;
      f.sub.forEach(function (sid) {
        const v = d.carga[sid][i];
        if (v !== null && v !== undefined) {
          s += v;
          algum = true;
        }
      });
      if (algum && (data === null || s > pico)) {
        pico = s;
        data = d.datas[i];
      }
    }

    return {
      ate: zeros(mesRef, 2) + "/" + zeros(anoRef, 4),
      energia_twh: arred(atual / 1e6, 1),
      variacao_pct: anterior ? arred((atual / anterior - 1) * 100, 1) : null,
      pico_data: data,
      pico_gw: arred(pico / 1000, 1),
    };
  }

  /* ---------- api/subsistemas.php ---------- */

  function subsistemas(q) {
    const f = filtros(q);
    const compl = mesesCompletos(f);
    const nMax = compl.length
      ? Math.max.apply(
          null,
          compl.map(function (r) {
            return r.n;
          }),
        )
      : 0;

    const por = {};
    compl.forEach(function (r) {
      const o = por[r.sid] || (por[r.sid] = { atual: null, anterior: null });
      if (r.n > nMax - 12) {
        o.atual = (o.atual || 0) + r.energia;
      } else if (r.n > nMax - 24) {
        o.anterior = (o.anterior || 0) + r.energia;
      }
    });
    const ids = Object.keys(por).sort();
    const total = soma(
      ids.map(function (id) {
        return por[id].atual || 0;
      }),
    );

    const resumo = ids.map(function (id) {
      const o = por[id];
      return {
        nome: base.nomes[id],
        atual_twh: arred((o.atual || 0) / 1e6, 1),
        variacao_pct: o.anterior
          ? arred(((o.atual || 0) / o.anterior - 1) * 100, 1)
          : null,
        participacao: total ? arred(((o.atual || 0) / total) * 100, 1) : null,
      };
    });

    const anoRef = Math.floor((nMax - 1) / 12);
    const mesRef = nMax - anoRef * 12;

    // energia por ano, só anos com os 12 meses completos
    const acc = {};
    compl
      .filter(function (r) {
        return r.ano >= f.ini && r.ano <= f.fim;
      })
      .forEach(function (r) {
        const k = r.sid + "|" + r.ano;
        const o =
          acc[k] || (acc[k] = { sid: r.sid, ano: r.ano, valor: 0, n: 0 });
        o.valor += r.energia;
        o.n++;
      });
    const cheios = Object.keys(acc)
      .map(function (k) {
        return acc[k];
      })
      .filter(function (o) {
        return o.n === 12;
      })
      .sort(function (a, b) {
        return a.ano - b.ano || (a.sid < b.sid ? -1 : a.sid > b.sid ? 1 : 0);
      });
    const anos = unicos(
      cheios.map(function (o) {
        return o.ano;
      }),
    );
    const nomesOrdem = unicos(
      cheios.map(function (o) {
        return base.nomes[o.sid];
      }),
    );
    const anual = nomesOrdem.map(function (nome) {
      return {
        name: nome,
        data: anos.map(function (a) {
          const o = cheios.filter(function (x) {
            return base.nomes[x.sid] === nome && x.ano === a;
          })[0];
          return o ? arred(o.valor / 1e6, 1) : null;
        }),
      };
    });

    return {
      ate: zeros(mesRef, 2) + "/" + zeros(anoRef, 4),
      resumo: resumo,
      anual: { anos: anos, series: anual },
    };
  }

  /* ---------- api/sazonalidade.php ---------- */

  // índice de cada mês (100 = média do ano), médio entre os anos completos
  function perfil(porAno) {
    const acum = new Array(12).fill(0);
    let n = 0;
    Object.keys(porAno).forEach(function (ano) {
      const meses = porAno[ano];
      const chaves = Object.keys(meses);
      if (chaves.length !== 12) {
        return;
      }
      const media =
        soma(
          chaves.map(function (m) {
            return meses[m];
          }),
        ) / 12;
      chaves.forEach(function (m) {
        acum[Number(m) - 1] += (meses[m] / media) * 100;
      });
      n++;
    });
    if (!n) {
      return null;
    }
    return acum.map(function (s) {
      return arred(s / n, 1);
    });
  }

  function sazonalidade(q) {
    const f = filtros(q);
    const porSub = {};
    const total = {};
    mesesCompletos(f)
      .filter(function (r) {
        return r.ano >= f.ini && r.ano <= f.fim;
      })
      .forEach(function (r) {
        if (!porSub[r.sid]) {
          porSub[r.sid] = {};
        }
        if (!porSub[r.sid][r.ano]) {
          porSub[r.sid][r.ano] = {};
        }
        porSub[r.sid][r.ano][r.mes] = r.carga;
        if (!total[r.ano]) {
          total[r.ano] = {};
        }
        total[r.ano][r.mes] = (total[r.ano][r.mes] || 0) + r.carga;
      });

    const mensal = [];
    f.sub.forEach(function (s) {
      if (!porSub[s]) {
        return;
      }
      const p = perfil(porSub[s]);
      if (p) {
        mensal.push({ name: base.nomes[s], data: p });
      }
    });
    const sistema = perfil(total);

    // dia da semana: cada dia dividido pela carga média do seu mês, depois média por dia da semana
    const ac = {};
    const d = base.diario;
    for (let i = 0; i < d.datas.length; i++) {
      const p = d.datas[i].split("-");
      const ano = Number(p[0]);
      const mes = Number(p[1]);
      if (ano < f.ini || ano > f.fim) {
        continue;
      }
      const dow =
        new Date(Date.UTC(ano, mes - 1, Number(p[2]))).getUTCDay() + 1;
      f.sub.forEach(function (s) {
        const c = d.carga[s][i];
        const m = base.idx[s + "|" + ano + "|" + mes];
        if (c === null || c === undefined || !m || !m.completo) {
          return;
        }
        if (!ac[s]) {
          ac[s] = {};
        }
        if (!ac[s][dow]) {
          ac[s][dow] = { soma: 0, n: 0 };
        }
        ac[s][dow].soma += c / m.carga;
        ac[s][dow].n++;
      });
    }
    const semana = [];
    f.sub.forEach(function (s) {
      if (!ac[s]) {
        return;
      }
      semana.push({
        name: base.nomes[s],
        data: ORDEM_DOW.map(function (dow) {
          return ac[s][dow]
            ? arred((ac[s][dow].soma / ac[s][dow].n) * 100, 1)
            : null;
        }),
      });
    });

    // mapa de calor: carga média do sistema (GW) por ano e mês
    const anos = Object.keys(total)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      });
    const calor = anos.map(function (a) {
      const linha = [];
      for (let m = 1; m <= 12; m++) {
        linha.push(
          total[a][m] !== undefined ? arred(total[a][m] / 1000, 1) : null,
        );
      }
      return { name: String(a), data: linha };
    });
    const completos = anos.filter(function (a) {
      return Object.keys(total[a]).length === 12;
    }).length;

    return {
      meses: MESES_ABR,
      anos_perfil: completos,
      sistema: sistema,
      mensal: mensal,
      semana: { dias: NOMES_DOW, series: semana },
      calor: calor,
    };
  }

  /* ---------- api/detalhe.php ---------- */

  function detalhe(q) {
    const f = filtros(q);
    const reg = SUBSISTEMAS.indexOf(q.reg) !== -1 ? q.reg : null;
    let ano = inteiro(q.ano, 0);
    let mes = inteiro(q.mes, 0);
    if (ano < 2000 || ano > 2100) {
      ano = 0;
    }
    if (mes < 1 || mes > 12 || !ano) {
      mes = 0;
    }

    const subs = reg ? [reg] : f.sub;
    const nomes = base.nomes;
    const escopo = reg
      ? nomes[reg]
      : subs.length === 4
        ? "todas as regiões"
        : subs
            .map(function (s) {
              return nomes[s];
            })
            .join(", ");
    const arquivo =
      "carga_" +
      (reg ? reg.toLowerCase() : "regioes") +
      (ano ? "_" + ano : "") +
      (mes ? "-" + zeros(mes, 2) : "");

    let linhas = [];
    let colunas;
    let titulo;

    if (ano && mes && reg) {
      // dias de um mês, de uma região
      const prefixo = zeros(ano, 4) + "-" + zeros(mes, 2) + "-";
      const d = base.diario;
      for (let i = 0; i < d.datas.length; i++) {
        if (d.datas[i].indexOf(prefixo) !== 0 || d.carga[reg][i] === null) {
          continue;
        }
        linhas.push({
          data: d.datas[i],
          carga: arred(d.carga[reg][i], 1),
          energia: arred(d.energia[reg][i], 1),
        });
      }
      colunas = [
        { k: "data", rot: "Data", tipo: "data" },
        { k: "carga", rot: "Carga média (MW)", tipo: "num1" },
        { k: "energia", rot: "Energia (MWh)", tipo: "num0" },
      ];
      titulo = inicial(MESES_EXT[mes - 1]) + " de " + ano + " · " + nomes[reg];
    } else if (ano && mes) {
      // um mês, uma linha por região, com variação da carga contra o mesmo mês do ano anterior
      subs
        .slice()
        .sort()
        .forEach(function (sid) {
          const a = base.idx[sid + "|" + ano + "|" + mes];
          if (!a) {
            return;
          }
          const p = base.idx[sid + "|" + (ano - 1) + "|" + mes];
          const ant = p ? p.carga : 0;
          linhas.push({
            regiao: nomes[sid],
            energia: arred(a.energia / 1000, 1),
            carga: arred(a.carga, 0),
            dias: a.dias,
            var: ant ? arred((a.carga / ant - 1) * 100, 1) : null,
          });
        });
      colunas = [
        { k: "regiao", rot: "Região", tipo: "txt" },
        { k: "energia", rot: "Energia (GWh)", tipo: "num1" },
        { k: "carga", rot: "Carga média (MW)", tipo: "num0" },
        { k: "dias", rot: "Dias com dados", tipo: "num0" },
        { k: "var", rot: "Carga vs mesmo mês do ano anterior", tipo: "pct" },
      ];
      titulo = inicial(MESES_EXT[mes - 1]) + " de " + ano + " · " + escopo;
    } else {
      // ano inteiro, ou série mensal dentro do filtro de anos
      let rows;
      if (ano) {
        rows = base.mensal
          .filter(function (r) {
            return r.ano === ano && subs.indexOf(r.sid) !== -1;
          })
          .sort(function (a, b) {
            return (
              a.mes - b.mes || (a.sid < b.sid ? -1 : a.sid > b.sid ? 1 : 0)
            );
          });
        titulo = "Ano " + ano + " · " + escopo;
      } else {
        rows = base.mensal
          .filter(function (r) {
            return (
              subs.indexOf(r.sid) !== -1 && r.ano >= f.ini && r.ano <= f.fim
            );
          })
          .sort(function (a, b) {
            return a.n - b.n || (a.sid < b.sid ? -1 : a.sid > b.sid ? 1 : 0);
          });
        titulo = escopo + " · " + f.ini + " a " + f.fim;
      }
      linhas = rows.map(function (r) {
        return {
          periodo: MESES_ABR[r.mes - 1] + "/" + r.ano,
          regiao: nomes[r.sid],
          energia: arred(r.energia / 1000, 1),
          carga: arred(r.carga, 0),
          dias: r.dias,
        };
      });
      colunas = [
        { k: "periodo", rot: "Período", tipo: "txt" },
        { k: "regiao", rot: "Região", tipo: "txt" },
        { k: "energia", rot: "Energia (GWh)", tipo: "num1" },
        { k: "carga", rot: "Carga média (MW)", tipo: "num0" },
        { k: "dias", rot: "Dias com dados", tipo: "num0" },
      ];
    }

    return {
      titulo: titulo,
      colunas: colunas,
      linhas: linhas,
      arquivo: arquivo,
    };
  }

  /* ---------- api/previsao.php ---------- */

  function previsao(q) {
    const f = filtros(q);
    const nomes = Object.assign({ TOTAL: "Total do sistema" }, base.nomes);
    const ids = f.sub.slice();
    if (ids.length === 4) {
      ids.push("TOTAL");
    }
    const porSid = function (a, b) {
      return a < b ? -1 : a > b ? 1 : 0;
    };

    const metricas = {};
    let treino = null;
    let gerado = null;
    base.prevMetricas
      .slice()
      .sort(function (a, b) {
        return porSid(a.subsistema_id, b.subsistema_id);
      })
      .forEach(function (r) {
        if (ids.indexOf(r.subsistema_id) === -1) {
          return;
        }
        metricas[r.subsistema_id] = {
          id: r.subsistema_id,
          nome: nomes[r.subsistema_id] || r.subsistema_id,
          metodo: r.metodo,
          janelas: Number(r.janelas),
          cobertura:
            r.cobertura === null || r.cobertura === undefined
              ? null
              : Number(r.cobertura),
          mape_modelo: Number(r.mape_modelo),
          mape_baseline: Number(r.mape_baseline),
          mae_modelo: Number(r.mae_modelo_gwh),
          mae_baseline: Number(r.mae_baseline_gwh),
        };
        treino = { inicio: r.treino_inicio, fim: r.treino_fim };
        gerado = r.gerado_em;
      });
    if (!Object.keys(metricas).length) {
      return { vazio: true };
    }

    // eixo de meses: do início do treino até 12 meses depois do fim
    const meses = [];
    let y = Number(treino.inicio.slice(0, 4));
    let m = Number(treino.inicio.slice(5, 7));
    const limite =
      Number(treino.fim.slice(0, 4)) * 12 + Number(treino.fim.slice(5, 7)) + 12;
    while (y * 12 + m <= limite) {
      meses.push(zeros(y, 4) + "-" + zeros(m, 2));
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
    const pos = {};
    meses.forEach(function (c, i) {
      pos[c] = i;
    });
    const n = meses.length;

    const ordem = ["TOTAL", "N", "NE", "S", "SE"];
    const vazio = function () {
      return new Array(n).fill(null);
    };
    const series = {};
    ordem.forEach(function (id) {
      if (ids.indexOf(id) === -1) {
        return;
      }
      series[id] = {
        id: id,
        nome: nomes[id],
        real: vazio(),
        teste: vazio(),
        futuro: vazio(),
        inf: vazio(),
        sup: vazio(),
      };
    });

    const linhas = [];
    base.prevMensal
      .slice()
      .sort(function (a, b) {
        return porSid(a[0], b[0]) || porSid(a[1], b[1]);
      })
      .forEach(function (r) {
        const id = r[0];
        const mes = r[1].slice(0, 7);
        const i = pos[mes];
        if (ids.indexOf(id) === -1 || i === undefined || !series[id]) {
          return;
        }
        if (r[2] === "teste") {
          series[id].teste[i] = r[3];
        } else {
          series[id].futuro[i] = r[3];
          series[id].inf[i] = r[4];
          series[id].sup[i] = r[5];
        }
        linhas.push({
          regiao: nomes[id],
          mes: mes,
          tipo: r[2],
          previsto: r[3],
          inf80: r[4],
          sup80: r[5],
          baseline: r[6] === null ? null : r[6],
          real: r[7] === null ? null : r[7],
        });
      });

    // histórico real (meses completos desde o início do treino); o total soma os quatro subsistemas
    const nIni =
      Number(treino.inicio.slice(0, 4)) * 12 +
      Number(treino.inicio.slice(5, 7));
    const acum = {};
    const cont = {};
    base.mensal.forEach(function (r) {
      if (!r.completo || r.n < nIni) {
        return;
      }
      const i = pos[zeros(r.ano, 4) + "-" + zeros(r.mes, 2)];
      if (i === undefined) {
        return;
      }
      const gwh = r.energia / 1000;
      if (series[r.sid]) {
        series[r.sid].real[i] = arred(gwh, 1);
      }
      acum[i] = (acum[i] || 0) + gwh;
      cont[i] = (cont[i] || 0) + 1;
    });
    if (series.TOTAL) {
      Object.keys(acum).forEach(function (i) {
        if (cont[i] === 4) {
          series.TOTAL.real[i] = arred(acum[i], 1);
        }
      });
    }

    // resumo: próximos 12 meses x últimos 12 meses reais
    const alvo = series.TOTAL ? ["TOTAL"] : Object.keys(series);
    let prox = 0;
    let ult = 0;
    alvo.forEach(function (id) {
      for (let i = n - 12; i < n; i++) {
        prox += series[id].futuro[i] || 0;
      }
      for (let i = n - 24; i < n - 12; i++) {
        ult += series[id].real[i] || 0;
      }
    });

    return {
      meses: meses,
      series: ordem
        .filter(function (id) {
          return series[id];
        })
        .map(function (id) {
          return series[id];
        }),
      metricas: ordem
        .filter(function (id) {
          return metricas[id];
        })
        .map(function (id) {
          return metricas[id];
        }),
      resumo: {
        de: meses[n - 12],
        ate: meses[n - 1],
        prox_twh: arred(prox / 1000, 1),
        ult_twh: arred(ult / 1000, 1),
        var_pct: ult ? arred((prox / ult - 1) * 100, 1) : null,
      },
      treino: treino,
      gerado_em: gerado,
      linhas: linhas,
    };
  }

  /* ---------- ligação com as páginas ---------- */

  const ROTAS = {
    carga_mensal: cargaMensal,
    kpis: kpis,
    subsistemas: subsistemas,
    sazonalidade: sazonalidade,
    detalhe: detalhe,
    previsao: previsao,
  };

  function carregar() {
    if (!carregando) {
      carregando = fetch("data/dados.json")
        .then(function (r) {
          if (!r.ok) {
            throw new Error(
              "data/dados.json não encontrado (HTTP " + r.status + ")",
            );
          }
          return r.json();
        })
        .then(function (j) {
          base = preparar(j);
          return base;
        });
    }
    return carregando;
  }

  // as páginas continuam chamando $.getJSON('api/xxx.php?...'); aqui a chamada é respondida localmente.
  // Aceita as três formas do jQuery: getJSON(url), getJSON(url, sucesso) e getJSON(url, dados, sucesso).
  if (window.jQuery) {
    const original = jQuery.getJSON;
    jQuery.getJSON = function (url, dados, sucesso) {
      const m = /^api\/(\w+)\.php(?:\?(.*))?$/.exec(String(url));
      if (!m || !ROTAS[m[1]]) {
        return original.apply(this, arguments);
      }
      if (typeof dados === "function") {
        sucesso = dados;
        dados = null;
      }
      const q = parseQuery(m[2] || "");
      if (dados && typeof dados === "object") {
        Object.keys(dados).forEach(function (k) {
          q[k] = dados[k];
        });
      }
      const d = jQuery.Deferred();
      if (typeof sucesso === "function") {
        d.done(sucesso);
      }
      carregar()
        .then(function () {
          const resposta = ROTAS[m[1]](q);
          const xhr = { responseJSON: resposta, status: 200 };
          d.resolve(resposta, "success", xhr);
          jQuery(document).trigger("ajaxComplete", [xhr, { url: String(url) }]);
        })
        .catch(function (e) {
          console.error(e);
          d.reject(
            { responseText: String(e && e.message ? e.message : e) },
            "error",
            String(e && e.message ? e.message : e),
          );
        });
      return d.promise();
    };
  }

  window.ApiEstatica = {
    rotas: ROTAS,
    usar: function (json) {
      base = preparar(json);
    },
  };
})();
