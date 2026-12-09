/* Módulo de Grafo de correlación (grafo_correlacion.html) — T11 del T15.
   Nodos, aristas, comunidades y centralidad; el umbral se recalcula desde la matriz de
   correlación real y se compara con el contrato. Entrada: t15/16_grafo_correlacion.json + 04. */
(function (global) {
  "use strict";
  const comun = global.EIA ? global : require("./common.js");
  const EIA = comun.EIA;
  const ARCHIVO = "t15/16_grafo_correlacion.json", MATRIZ = "04_matriz_correlacion_covarianza.json";

  /* ═════════════ Modelo de vista (puro) ═════════════ */

  function nodos(d) {
    return (d.nodos || []).slice().sort((a, b) => (b.intermediacion - a.intermediacion) || (a.ticker < b.ticker ? -1 : 1));
  }

  function comunidades(d) { return (d.comunidades || []).slice(); }
  function resumen(d) { return d.resumen || {}; }

  /** Cuenta aristas con correlación ≥ umbral (triángulo superior, sin diagonal). */
  function contarAristas(corr, umbral) {
    let n = 0;
    for (let i = 0; i < corr.length; i++) for (let j = i + 1; j < corr.length; j++) if (Number(corr[i][j]) >= umbral) n++;
    return n;
  }

  /** Aristas con correlación ≥ umbral desde la matriz completa (triángulo superior, sin diagonal). */
  function aristasDesdeMatriz(tickers, corr, umbral) {
    const salida = [];
    for (let i = 0; i < corr.length; i++) {
      for (let j = i + 1; j < corr.length; j++) {
        const r = Number(corr[i][j]);
        if (r >= umbral) salida.push({ a: tickers[i], b: tickers[j], correlacion: r });
      }
    }
    return salida;
  }

  /** Compara los conteos recalculados con la referencia del contrato para 0,3 / 0,5 / 0,7. */
  function compararUmbrales(corr, ref) {
    const alternativo = (ref || {}).umbral_alternativo || {};
    return Object.keys(alternativo).map(k => {
      const corte = Number(k), archivo = Number(alternativo[k]), navegador = contarAristas(corr, corte);
      return { corte, archivo, navegador, coincide: archivo === navegador };
    }).sort((a, b) => a.corte - b.corte);
  }

  const GrafoCorrelacion = { nodos, comunidades, resumen, contarAristas, aristasDesdeMatriz, compararUmbrales, ARCHIVO, MATRIZ };
  if (typeof module !== "undefined" && module.exports) module.exports = GrafoCorrelacion;
  if (typeof document === "undefined") return;
  global.GrafoCorrelacion = GrafoCorrelacion;

  /* ═════════════ Pintado (DOM) ═════════════ */
  const { $ } = comun, esc = EIA.esc, t = (k, p) => EIA.t(k, p);
  const num = (x, d) => EIA.fmt.num(x, d == null ? 3 : d);
  const pct = (x, d) => EIA.fmt.pct(Number(x) * 100, d == null ? 1 : d, { signo: false });
  let D = null, umbral = null, enlazado = false;

  function etiquetaComunidad(i) { return t("grafo_correlacion.comunidad_n", { n: EIA.fmt.ent(i + 1) }); }

  function pintarTarjetas() {
    const r = resumen(D.c16);
    const kpi = (rotulo, valor) => `<div class="card kpi"><div class="mut">${esc(rotulo)}</div><div class="v">${esc(valor)}</div></div>`;
    $("#tarjetas").innerHTML = [
      kpi(t("grafo_correlacion.k_nodos"), EIA.fmt.ent(r.nodos)),
      kpi(t("grafo_correlacion.k_aristas"), EIA.fmt.ent(r.aristas)),
      kpi(t("grafo_correlacion.k_densidad"), num(r.densidad)),
      kpi(t("grafo_correlacion.k_grado"), num(r.grado_medio)),
      kpi(t("grafo_correlacion.k_hhi"), num(r.hhi_intermediacion)),
      kpi(t("grafo_correlacion.k_central"), r.nodo_mas_central || "—")
    ].join("");
  }

  function categoriaDe() {
    const mapa = new Map();
    comunidades(D.c16).forEach((g, i) => g.forEach(tk => mapa.set(tk, i)));
    return mapa;
  }

  function pintarGrafo() {
    const cat = categoriaDe(), cs = comunidades(D.c16);
    const nodosD = D.c16.nodos || [], maxFuerza = Math.max.apply(null, nodosD.map(n => n.fuerza || 0).concat([1]));
    const aristas = D.c04 && D.c04.correlacion
      ? aristasDesdeMatriz(D.c04.tickers, D.c04.correlacion, umbral)
      : (D.c16.aristas || []).filter(a => Number(a.correlacion) >= umbral);
    EIA.ui.grafico($("#grafo"), {
      id: "graf-correlacion", titulo: t("grafo_correlacion.grafico_titulo", { umbral: num(umbral, 1) }), alto: 520,
      resumen: () => t("grafo_correlacion.grafico_resumen", {
        nodos: EIA.fmt.ent(nodosD.length), aristas: EIA.fmt.ent(aristas.length), central: resumen(D.c16).nodo_mas_central || ""
      }),
      opciones: (colores) => ({
        color: colores,
        tooltip: {
          formatter: p => p.dataType === "edge"
            ? `${p.data.source} — ${p.data.target}: ${EIA.fmt.num(p.data.value, 3)}`
            : `${p.data.name}: ${EIA.fmt.num(p.data.value, 3)}`
        },
        legend: [{ bottom: 0, type: "scroll", data: cs.map((_, i) => etiquetaComunidad(i)) }],
        series: [{
          type: "graph", layout: "force", roam: true, draggable: true,
          force: { repulsion: 190, edgeLength: [40, 130], gravity: 0.08 },
          categories: cs.map((_, i) => ({ name: etiquetaComunidad(i) })),
          data: nodosD.map(n => ({
            name: n.ticker, value: n.fuerza, category: cat.has(n.ticker) ? cat.get(n.ticker) : 0,
            symbolSize: 8 + 26 * (Number(n.fuerza || 0) / maxFuerza)
          })),
          links: aristas.map(a => ({
            source: a.a, target: a.b, value: a.correlacion,
            lineStyle: { width: 1 + 4 * ((a.correlacion - umbral) / Math.max(1 - umbral, 1e-9)), opacity: 0.55 }
          })),
          label: { show: true, position: "right", fontSize: 10 },
          lineStyle: { color: "source" },
          emphasis: { focus: "adjacency" }
        }]
      }),
      tabla: () => ({
        id: "tabla-nodos-grafo", titulo: t("grafo_correlacion.nodos_caption"),
        filas: nodos(D.c16), claveFila: f => f.ticker, orden: { clave: "intermediacion", dir: "desc" },
        columnas: [
          { clave: "ticker", titulo: t("t15.col_nodo"), tipo: "texto", ordenable: true, fmt: v => esc(v) },
          { clave: "grado", titulo: t("t15.col_grado"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
          { clave: "fuerza", titulo: t("t15.col_fuerza"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
          { clave: "intermediacion", titulo: t("t15.col_inter"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) }
        ]
      })
    });
  }

  function pintarNodos() {
    EIA.ui.tabla($("#nodos"), {
      id: "tabla-nodos-centralidad", titulo: t("grafo_correlacion.nodos_caption"),
      filas: nodos(D.c16), claveFila: f => f.ticker, orden: { clave: "intermediacion", dir: "desc" },
      columnas: [
        { clave: "ticker", titulo: t("t15.col_nodo"), tipo: "texto", ordenable: true, fmt: v => esc(v) },
        { clave: "grado", titulo: t("t15.col_grado"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "fuerza", titulo: t("t15.col_fuerza"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "intermediacion", titulo: t("t15.col_inter"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) }
      ]
    });
  }

  function pintarComunidades() {
    $("#comunidades").innerHTML = `<ul class="lista-comunidades">${comunidades(D.c16).map((g, i) =>
      `<li><strong>${esc(etiquetaComunidad(i))}</strong> <span class="mut">${esc(t("grafo_correlacion.comunidad_tamano", { n: EIA.fmt.ent(g.length) }))}</span><p>${g.map(x => esc(x)).join(", ")}</p></li>`).join("")}</ul>`;
  }

  function pintarComparacion() {
    if (!D.c04 || !D.c04.correlacion) { $("#tabla-umbral").innerHTML = `<p class="mut">${esc(t("t15.sin_datos_titulo"))}</p>`; return; }
    const filas = compararUmbrales(D.c04.correlacion, D.c16.referencia_ingenuas);
    EIA.ui.tabla($("#tabla-umbral"), {
      id: "tabla-umbral-aristas", titulo: t("grafo_correlacion.umbral_caption"),
      filas, claveFila: f => String(f.corte), orden: { clave: "corte", dir: "asc" },
      columnas: [
        { clave: "corte", titulo: t("t15.col_umbral"), tipo: "num", ordenable: true, fmt: v => esc(num(v, 1)) },
        { clave: "archivo", titulo: t("grafo_correlacion.col_archivo"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "navegador", titulo: t("grafo_correlacion.col_navegador"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "coincide", titulo: t("grafo_correlacion.col_coincide"), tipo: "texto", ordenable: true,
          valor: f => (f.coincide ? 1 : 0),
          fmt: v => v ? `<span class="chip chip-up"><span aria-hidden="true">✓</span> ${esc(t("comun.si"))}</span>` : `<span class="chip chip-dn"><span aria-hidden="true">✕</span> ${esc(t("comun.no"))}</span>` }
      ]
    });
  }

  function pintarReferencias() {
    const r = D.c16.referencia_ingenuas || {}, g = r.grafo_completo;
    $("#referencias").innerHTML = g ? `<p>${esc(t("grafo_correlacion.ref_completo", {
      aristas: EIA.fmt.ent(g.aristas), n: EIA.fmt.ent((D.c16.nodos || []).length)
    }))}</p>` : `<p class="mut">${esc(t("t15.sin_datos_titulo"))}</p>`;
  }

  function pintarLectura() {
    $("#lectura").innerHTML = `<li>${esc(t("grafo_correlacion.lectura_texto"))}</li>`;
  }

  function enlazar() {
    if (enlazado) return;
    enlazado = true;
    EIA.ui.segmentado($("#selector-umbral"), {
      etiqueta: t("grafo_correlacion.umbral_titulo"), valor: String(umbral),
      opciones: [0.3, 0.5, 0.7].map(v => [String(v), num(v, 1)]),
      alCambiar(v) {
        umbral = Number(v);
        EIA.ui.anunciar(t("grafo_correlacion.umbral_elegido", { umbral: num(umbral, 1) }));
        pintarGrafo();
      }
    });
  }

  function pintar(datos) {
    D = datos;
    if (D.sinDatos) {
      $("#estado").hidden = false;
      $("#estado").innerHTML = EIA.ui.vacio({ icono: "alerta", titulo: t("t15.sin_datos_titulo"), texto: t("t15.sin_datos_texto") });
      ["#grafo", "#tarjetas", "#nodos", "#comunidades", "#selector-umbral", "#tabla-umbral", "#referencias", "#lectura"].forEach(s => { const n = $(s); if (n) n.innerHTML = ""; });
      return;
    }
    $("#estado").hidden = true; $("#estado").innerHTML = "";
    umbral = Number((D.c16.metodo || {}).umbral);
    if (!Number.isFinite(umbral)) umbral = 0.5;
    enlazar();
    pintarGrafo(); pintarTarjetas(); pintarNodos(); pintarComunidades(); pintarComparacion(); pintarReferencias(); pintarLectura();
  }

  EIA.modulo({
    id: "grafo_correlacion",
    fuente: "t15",
    async cargar() {
      try {
        const [c16, c04] = await EIA.todos([EIA.datos(ARCHIVO, { modo: "real" }), EIA.datos(MATRIZ, { modo: "real" })]);
        return { c16, c04 };
      } catch (e) { return { sinDatos: true, error: e }; }
    },
    pintar
  });
})(typeof window !== "undefined" ? window : globalThis);
