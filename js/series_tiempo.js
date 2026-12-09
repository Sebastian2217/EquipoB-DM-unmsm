/* Módulo de Series de tiempo (series_tiempo.html) — T10 del T15.
   Cierre, media móvil y banda de dos desviaciones frente a la persistencia.
   Entrada: t15/15_series_tiempo.json. Ninguna cifra está escrita aquí. */
(function (global) {
  "use strict";
  const comun = global.EIA ? global : require("./common.js");
  const EIA = comun.EIA;
  const ARCHIVO = "t15/15_series_tiempo.json";

  /* ═════════════ Modelo de vista (puro) ═════════════ */

  /** Lista de activos con sus métricas, ordenada por mejora (de mejor a peor). */
  function activos(d) {
    return (d.activos || []).map(a => Object.assign({}, a, { serie: undefined }))
      .sort((a, b) => (b.mejora_mae_pct - a.mejora_mae_pct) || (a.ticker < b.ticker ? -1 : 1));
  }

  /** Serie completa del activo pedido (o null). */
  function serie(d, ticker) {
    return (d.activos || []).find(a => a.ticker === ticker) || null;
  }

  /** Fila de métricas de un activo, sin el arreglo de puntos. */
  function fila(d, ticker) {
    const a = serie(d, ticker);
    if (!a) return null;
    const f = Object.assign({}, a); delete f.serie; return f;
  }

  function resumen(d) { return d.resumen || {}; }

  const SeriesTiempo = { activos, serie, fila, resumen, ARCHIVO };
  if (typeof module !== "undefined" && module.exports) module.exports = SeriesTiempo;
  if (typeof document === "undefined") return;
  global.SeriesTiempo = SeriesTiempo;

  /* ═════════════ Pintado (DOM) ═════════════ */
  const { $ } = comun, esc = EIA.esc, t = (k, p) => EIA.t(k, p);
  const num = (x, d) => EIA.fmt.num(x, d == null ? 3 : d);
  const pct = (x, d) => EIA.fmt.pct(Number(x), d == null ? 2 : d); // ya viene en puntos porcentuales
  let D = null, elegido = null, enlazado = false;
  const ruta = EIA.ruta.vista("series_tiempo", { t: "" }, "t");

  function validos() { return (D.c15.activos || []).map(a => a.ticker); }
  function leerActivo() {
    const r = ruta.leer(), lista = validos();
    return lista.includes(r.t) ? r.t : (lista.includes(elegido) ? elegido : lista[0]);
  }

  function pintarSelector() {
    const lista = validos();
    $("#activo").innerHTML = lista.map(tk => `<option value="${esc(tk)}"${tk === elegido ? " selected" : ""}>${esc(tk)}</option>`).join("");
  }

  function pintarResumen() {
    const f = fila(D.c15, elegido);
    if (!f) { $("#resumen-serie").textContent = ""; return; }
    $("#resumen-serie").textContent = t("series_tiempo.resumen_activo", {
      activo: f.ticker, obs: EIA.fmt.ent(f.n_observaciones), prueba: EIA.fmt.ent(f.n_prueba),
      mejora: pct(f.mejora_mae_pct), cobertura: EIA.fmt.pct(f.cobertura_banda * 100, 2, { signo: false })
    });
    $("#ref-persistencia").textContent = t("series_tiempo.ref_persistencia", {
      modelo: num(f.mae_modelo), persistencia: num(f.mae_persistencia)
    });
  }

  function pintarResumenGlobal() {
    const r = resumen(D.c15);
    $("#resumen-global").textContent = Number.isFinite(r.mejoran)
      ? t("series_tiempo.resumen_global", {
        mejoran: EIA.fmt.ent(r.mejoran), n: EIA.fmt.ent(r.activos), media: pct(r.mejora_media_pct),
        cobertura: EIA.fmt.pct(r.cobertura_media_banda * 100, 2, { signo: false })
      }) : "";
  }

  function pintarGrafico() {
    const a = serie(D.c15, elegido);
    if (!a) { $("#grafico").innerHTML = ""; return; }
    const s = a.serie || [], fechas = s.map(p => String(p.fecha).slice(0, 10));
    const linea = (nombre, clave) => ({ nombre, valores: s.map(p => p[clave]), etiquetas: fechas, tipo: "tiempo", formato: v => EIA.fmt.usd(v, 2) });
    const fmtLinea = (v) => EIA.fmt.usd(v, 2);
    EIA.ui.grafico($("#grafico"), {
      id: "graf-serie-tiempo", titulo: t("series_tiempo.grafico_titulo", { ticker: elegido }), alto: 420,
      resumen: () => {
        const ini = s[0], fin = s[s.length - 1];
        return t("series_tiempo.grafico_resumen", {
          activo: elegido, desde: EIA.fmt.fecha(ini.fecha), hasta: EIA.fmt.fecha(fin.fecha),
          cierre: EIA.fmt.usd(fin.cierre, 2), media: EIA.fmt.usd(fin.media, 2)
        });
      },
      opciones: (colores) => ({
        color: colores,
        tooltip: { trigger: "axis" },
        legend: { bottom: 0, type: "scroll", data: [t("series_tiempo.serie_cierre"), t("series_tiempo.serie_media"), t("series_tiempo.serie_banda_inf"), t("series_tiempo.serie_banda_sup")] },
        grid: { left: 56, right: 24, top: 24, bottom: 64 },
        xAxis: { type: "category", data: fechas, boundaryGap: false },
        yAxis: { type: "value", scale: true },
        series: [
          { name: t("series_tiempo.serie_cierre"), type: "line", data: s.map(p => p.cierre), showSymbol: false, lineStyle: { width: 2 } },
          { name: t("series_tiempo.serie_media"), type: "line", data: s.map(p => p.media), showSymbol: false, lineStyle: { width: 2, type: "dashed" } },
          { name: t("series_tiempo.serie_banda_inf"), type: "line", data: s.map(p => p.banda_inf), showSymbol: false, lineStyle: { width: 1, type: "dotted" } },
          { name: t("series_tiempo.serie_banda_sup"), type: "line", data: s.map(p => p.banda_sup), showSymbol: false, lineStyle: { width: 1, type: "dotted" } }
        ]
      }),
      sonido: () => ({ series: [linea(t("series_tiempo.serie_cierre"), "cierre")], inicial: 0 }),
      tabla: () => ({
        id: "tabla-serie-tiempo", titulo: t("series_tiempo.grafico_tabla_caption", { ticker: elegido }),
        filas: s, claveFila: f => String(f.fecha), orden: null,
        columnas: [
          { clave: "fecha", titulo: t("series_tiempo.col_fecha"), tipo: "texto", fmt: v => esc(EIA.fmt.fecha(v)) },
          { clave: "cierre", titulo: t("series_tiempo.serie_cierre"), tipo: "num", fmt: v => esc(fmtLinea(v)) },
          { clave: "media", titulo: t("series_tiempo.serie_media"), tipo: "num", fmt: v => esc(fmtLinea(v)) },
          { clave: "banda_inf", titulo: t("series_tiempo.serie_banda_inf"), tipo: "num", fmt: v => esc(fmtLinea(v)) },
          { clave: "banda_sup", titulo: t("series_tiempo.serie_banda_sup"), tipo: "num", fmt: v => esc(fmtLinea(v)) }
        ]
      })
    });
  }

  function pintarTabla() {
    const filas = activos(D.c15);
    EIA.ui.tabla($("#tabla"), {
      id: "tabla-series-tiempo", titulo: t("series_tiempo.metricas_caption"),
      filas, claveFila: f => f.ticker, orden: { clave: "mejora_mae_pct", dir: "desc" },
      columnas: [
        { clave: "ticker", titulo: t("comun.activo"), tipo: "texto", ordenable: true, valor: f => f.ticker, fmt: v => esc(v) },
        { clave: "n_prueba", titulo: t("series_tiempo.col_prueba"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "mae_modelo", titulo: t("series_tiempo.col_mae_modelo"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "rmse_modelo", titulo: t("series_tiempo.col_rmse_modelo"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "mae_persistencia", titulo: t("series_tiempo.col_mae_persistencia"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "rmse_persistencia", titulo: t("series_tiempo.col_rmse_persistencia"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "mejora_mae_pct", titulo: t("series_tiempo.col_mejora"), tipo: "num", ordenable: true, fmt: v => EIA.ui.variacion(v) },
        { clave: "cobertura_banda", titulo: t("series_tiempo.col_cobertura"), tipo: "num", ordenable: true, fmt: v => esc(pct(v * 100)) }
      ]
    });
  }

  function pintarLectura() {
    $("#lectura").innerHTML = `<li>${esc(t("series_tiempo.lectura_texto"))}</li>`;
  }

  function enlazar() {
    if (enlazado) return;
    enlazado = true;
    $("#activo").addEventListener("change", e => {
      elegido = e.target.value;
      ruta.escribir({ t: elegido }, { nuevo: true });
      EIA.ui.anunciar(t("series_tiempo.activo_elegido", { ticker: elegido }));
      pintarResumen(); pintarGrafico();
    });
  }

  function pintar(datos) {
    D = datos;
    if (D.sinDatos) {
      $("#estado").hidden = false;
      $("#estado").innerHTML = EIA.ui.vacio({ icono: "alerta", titulo: t("t15.sin_datos_titulo"), texto: t("t15.sin_datos_texto") });
      ["#activo", "#resumen-serie", "#ref-persistencia", "#grafico", "#resumen-global", "#tabla", "#lectura"].forEach(s => { const n = $(s); if (n) n.innerHTML = ""; });
      return;
    }
    $("#estado").hidden = true; $("#estado").innerHTML = "";
    enlazar();
    elegido = leerActivo();
    ruta.escribir({ t: elegido });
    pintarSelector(); pintarResumen(); pintarGrafico(); pintarResumenGlobal(); pintarTabla(); pintarLectura();
  }

  EIA.modulo({
    id: "series_tiempo",
    fuente: "t15",
    async cargar() {
      try { return { c15: await EIA.datos(ARCHIVO, { modo: "real" }) }; }
      catch (e) { return { sinDatos: true, error: e }; }
    },
    pintar
  });
})(typeof window !== "undefined" ? window : globalThis);
