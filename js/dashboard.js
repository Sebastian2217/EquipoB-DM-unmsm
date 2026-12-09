/* Módulo Dashboard de mercado (index.html) — heredado de la Semana 4 y ampliado (R-HER-01, PLAN_MAESTRO §8.3 M1).
   Estructura del módulo de referencia (js/clasificacion.js): modelo de vista puro + pintado + EIA.modulo.
   Entradas: 10 (mercado), 03 (velas de 120 sesiones) y 02 (cierres de 504 sesiones). Ninguna cifra de datos está escrita aquí. */
(function (global) {
  "use strict";
  const comun = global.EIA ? global : require("./common.js");
  const EIA = comun.EIA;
  const ARCHIVO_MERCADO = "10_dashboard_mercado.json", ARCHIVO_VELAS = "03_ohlcv_sintetico_120d.json", ARCHIVO_CIERRES = "02_precios_sinteticos_504d.json";
  const REFERENCIAS = ["SPY", "QQQ", "EPU"];                        // tarjetas de la base del profesor
  /** Preajustes de rango: [clave, sesiones (21 por mes y 252 por año, contrato §6), unidad del rótulo, cantidad].
      null = toda la historia disponible. */
  const PREAJUSTES = [["1m", 21, "meses", 1], ["3m", 63, "meses", 3], ["velas", "velas"], ["1a", 252, "anios", 1], ["max", null]];
  /** Por defecto, todas las velas del archivo 03 (R-HER-01: «velas de 120 sesiones»); su número se lee del JSON. */
  const PREAJUSTE_POR_DEFECTO = "velas";

  /* ═════════════ Modelo de vista (puro) ═════════════ */

  // serieActivo y estadisticas viven en js/lib/mercado.js: las comparten el detalle de activo y el comparador (T-111)
  const Mk = (global.EIALib && global.EIALib.mercado) || require("./lib/mercado.js");
  const serieActivo = Mk.serieActivo, estadisticas = Mk.estadisticas;

  const filasUniverso = (c10, grupo) => c10.filter(a => !grupo || a.grupo === grupo);

  const Dashboard = { serieActivo, estadisticas, filasUniverso, PREAJUSTES, REFERENCIAS };
  if (typeof module !== "undefined" && module.exports) module.exports = Dashboard;
  if (typeof document === "undefined") return;
  global.Dashboard = Dashboard;

  /* ═════════════ Pintado (DOM) ═════════════ */
  const { $ } = comun, esc = EIA.esc, t = (k, p) => EIA.t(k, p);
  let D = null, elegido = null, S = null, enlazado = false, grafico = null;
  // Estado de la vista en la URL (Spec W14 G.5.2): ?t= es el recurso (pushState al cambiarlo); rango, fechas y grupo
  // refinan la vista (replaceState). Un valor que no existe vuelve al de por defecto.
  const vista = EIA.ruta.vista("dashboard", { rango: PREAJUSTE_POR_DEFECTO, desde: "", hasta: "", grupo: "" }, "t");
  const FECHA = /^\d{4}-\d{2}-\d{2}$/;
  function leerFiltros() {
    const f = vista.leer();
    if (f.rango !== "fechas" && !PREAJUSTES.some(p => p[0] === f.rango)) f.rango = PREAJUSTE_POR_DEFECTO;
    for (const k of ["desde", "hasta"]) if (!FECHA.test(f[k])) f[k] = "";
    if (f.grupo && !D.c10.some(a => a.grupo === f.grupo)) f.grupo = "";
    return f;
  }
  const guardarFiltros = cambio => vista.escribir(cambio);
  const rangoActual = () => {
    const f = leerFiltros();
    if (f.rango === "fechas") return { desde: f.desde || undefined, hasta: f.hasta || undefined };
    const p = PREAJUSTES.find(x => x[0] === f.rango) || PREAJUSTES.find(x => x[0] === PREAJUSTE_POR_DEFECTO);
    return { sesiones: p[1] === "velas" ? D.c03.fechas.length : (p[1] || undefined) };
  };

  function pintarKPIs() {
    $("#kpis").innerHTML = REFERENCIAS.map(tk => D.c10.find(a => a.ticker === tk)).filter(Boolean).map(a => `<div class="card kpi"><div class="mut">${esc(t("dashboard.kpi_nombre", { ticker: a.ticker, nombre: a.nombre }))}</div>
<div class="v">${esc(EIA.fmt.usd(a.ultimo))}</div><div>${esc(t("dashboard.kpi_hoy"))} ${EIA.ui.variacion(a.var_1d_pct)}</div></div>`).join("");
  }

  function pintarControles() {
    const f = leerFiltros();
    $("#activo").innerHTML = D.c10.map(a => `<option value="${esc(a.ticker)}"${a.ticker === elegido ? " selected" : ""}>${esc(t("dashboard.opcion_activo", { ticker: a.ticker, nombre: a.nombre }))}</option>`).join("");
    EIA.ui.segmentado($("#rango"), {
      etiqueta: t("dashboard.rango"), valor: f.rango,
      opciones: PREAJUSTES.map(p => [p[0], p[1] === "velas" ? t("dashboard.rango_velas", { n: D.c03.fechas.length }) : p[2] ? t("dashboard.rango_" + p[2], { n: p[3] }) : t("dashboard.rango_max")]).concat([["fechas", t("dashboard.rango_fechas")]]),
      alCambiar(v) { guardarFiltros({ rango: v }); $("#fechas").hidden = v !== "fechas"; pintarGrafico(); }
    });
    const f02 = D.c02.fechas;
    for (const id of ["desde", "hasta"]) { const el = $("#" + id); el.min = f02[0]; el.max = f02[f02.length - 1]; }
    const sesionesPorDefecto = D.c03.fechas.length;
    $("#desde").value = f.desde || f02[Math.max(0, f02.length - sesionesPorDefecto)];
    $("#hasta").value = f.hasta || f02[f02.length - 1];
    $("#fechas").hidden = f.rango !== "fechas";
    const grupos = Array.from(new Set(D.c10.map(a => a.grupo)));
    $("#filtro-grupo").innerHTML = `<option value="">${esc(t("comun.todos"))}</option>` + grupos.map(g => `<option value="${esc(g)}"${g === f.grupo ? " selected" : ""}>${esc(EIA.nombre("grupo", g))}</option>`).join("");
  }

  function opcionesGrafico(c) {
    return opcionesVelas(c, S, elegido);
  }
  /** Velas con el volumen en un segundo panel (Spec W13 G.4: «velas, volumen, rangos»), o línea de cierres.
      Se comparte con el detalle de activo por EIA.ui.opcionesVelas. */
  const opcionesVelas = (c, serie, nombre) => EIA.ui.opcionesVelas(c, serie, nombre);

  function pintarGrafico() {
    S = serieActivo(D.c02, D.c03, elegido, rangoActual());
    const est = estadisticas(S), num = v => esc(EIA.fmt.num(v));
    $("#nota-serie").textContent = S.tipo === "linea" ? t("dashboard.nota_linea", { n: D.c03.fechas.length }) : "";
    if (!est) { $("#grafico").innerHTML = EIA.ui.vacio({ icono: "mercado", titulo: t("dashboard.rango_vacio_titulo"), texto: t("dashboard.rango_vacio") }); grafico = null; return; }
    const columnas = [{ clave: "f", titulo: t("dashboard.col_fecha"), tipo: "texto", ordenable: true, fmt: v => esc(EIA.fmt.fecha(v)) }];
    if (S.tipo === "velas") columnas.push({ clave: "o", titulo: t("dashboard.col_apertura"), tipo: "num", ordenable: true, fmt: num }, { clave: "h", titulo: t("dashboard.col_maximo"), tipo: "num", ordenable: true, fmt: num }, { clave: "l", titulo: t("dashboard.col_minimo"), tipo: "num", ordenable: true, fmt: num });
    columnas.push({ clave: "c", titulo: t("dashboard.col_cierre"), tipo: "num", ordenable: true, fmt: num });
    if (S.tipo === "velas") columnas.push({ clave: "v", titulo: t("dashboard.col_volumen"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.compacto(v)) });
    grafico = EIA.ui.grafico($("#grafico"), {
      id: "velas", alto: S.tipo === "velas" ? 440 : 352,
      titulo: t(S.tipo === "velas" ? "dashboard.velas_titulo" : "dashboard.linea_titulo", { ticker: elegido }),
      opciones: opcionesGrafico,
      tabla: () => ({
        titulo: t(S.tipo === "velas" ? "dashboard.velas_tabla" : "dashboard.linea_tabla", { ticker: elegido }), columnas,
        filas: S.fechas.map((f, i) => ({ f, o: S.o && S.o[i], h: S.h && S.h[i], l: S.l && S.l[i], c: S.c[i], v: S.v && S.v[i] })), claveFila: x => x.f
      }),
      resumen: () => t("dashboard.velas_resumen", { ticker: elegido, ultimo: EIA.fmt.usd(est.ultimo), fecha: EIA.fmt.fecha(S.fechas[est.n - 1], "larga"), n: EIA.fmt.ent(est.n),
        variacion: EIA.fmt.pct(est.variacion), min: EIA.fmt.usd(est.min), max: EIA.fmt.usd(est.max) }),
      // T-27: exploración punto a punto (fecha y cierre) y sonido de los cierres
      sonido: () => ({ series: [{ nombre: t("dashboard.serie_cierre", { ticker: elegido }), valores: S.c, etiquetas: S.fechas.map(f => EIA.fmt.fecha(f)), formato: v => EIA.fmt.usd(v), indice: 0 }] })
    });
  }

  function pintarTabla() {
    const f = leerFiltros(), pct = (v, a) => EIA.ui.variacion(v);
    EIA.ui.tabla($("#universo"), {
      id: "tabla-universo", titulo: t("dashboard.universo_caption"),
      columnas: [
        { clave: "ticker", titulo: t("dashboard.col_ticker"), tipo: "texto", ordenable: true, fmt: v => esc(v) },
        { clave: "grupo", titulo: t("comun.grupo"), tipo: "texto", ordenable: true, valor: a => EIA.nombre("grupo", a.grupo), fmt: v => esc(v) },
        { clave: "ultimo", titulo: t("dashboard.col_ultimo"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.num(v)) },
        { clave: "var_1d_pct", titulo: t("dashboard.col_dias", { n: 1 }), tipo: "num", ordenable: true, fmt: pct },
        { clave: "var_5d_pct", titulo: t("dashboard.col_dias", { n: 5 }), tipo: "num", ordenable: true, fmt: pct },
        { clave: "var_1m_pct", titulo: t("dashboard.col_meses", { n: 1 }), tipo: "num", ordenable: true, fmt: pct },
        { clave: "var_3m_pct", titulo: t("dashboard.col_meses", { n: 3 }), tipo: "num", ordenable: true, fmt: pct },
        { clave: "volatilidad_anual_pct", titulo: t("dashboard.col_vol"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.pct(v, 1, { signo: false })) },
        { clave: "beta_vs_SPY", titulo: t("dashboard.col_beta"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.num(v)) },
        { clave: "watch", titulo: t("dashboard.col_watch"), tipo: "texto", valor: a => (EIA.watch.tiene(a.ticker) ? 1 : 0), fmt: (v, a) => botonWatch(a.ticker) },
        { clave: "detalle", titulo: t("dashboard.col_detalle"), tipo: "texto", fmt: (v, a) => `<a href="activo.html?t=${encodeURIComponent(a.ticker)}">${esc(t("dashboard.ver_detalle", { ticker: a.ticker }))}</a>` },
        { clave: "enlace", titulo: t("dashboard.col_enlace"), tipo: "texto", fmt: (v, a) => `<a href="clasificacion.html?t=${encodeURIComponent(a.ticker)}">${esc(t("dashboard.ver_clasificacion", { ticker: a.ticker }))}</a>` }
      ],
      filas: filasUniverso(D.c10, f.grupo), claveFila: a => a.ticker, elegida: elegido, menuActivo: a => a.ticker,
      alElegir(a) { elegir(a.ticker); }
    });
  }
  function botonWatch(tk) {
    const esta = EIA.watch.tiene(tk);
    return `<button type="button" class="estrella" data-watch="${esc(tk)}" aria-pressed="${esta}" aria-label="${esc(t(esta ? "dashboard.watch_quitar" : "dashboard.watch_agregar", { ticker: tk }))}"><span aria-hidden="true">${esta ? "★" : "☆"}</span></button>`;
  }

  function elegir(tk) {
    elegido = tk;
    EIA.setActivo(tk); // cambio de recurso: nueva entrada de historial
    EIA.ruta.titulo(tk);
    $("#activo").value = tk;
    pintarGrafico();
    pintarTabla();
    EIA.ui.anunciar(t("dashboard.seleccionado", { ticker: tk }));
  }

  function enlazar() {
    if (enlazado) return;
    enlazado = true;
    const main = $("main");
    main.addEventListener("change", e => {
      const el = e.target;
      if (el.id === "activo") elegir(el.value);
      else if (el.id === "filtro-grupo") { guardarFiltros({ grupo: el.value }); pintarTabla(); }
      else if (el.id === "desde" || el.id === "hasta") {
        // Si el usuario invierte las fechas se intercambian, para no mostrar un rango vacío
        let d = $("#desde").value, h = $("#hasta").value;
        if (d && h && d > h) { const x = d; d = h; h = x; $("#desde").value = d; $("#hasta").value = h; }
        guardarFiltros({ desde: d, hasta: h }); pintarGrafico();
      }
    });
    main.addEventListener("click", e => {
      const b = e.target.closest("button[data-watch]");
      if (!b) return;
      const tk = b.dataset.watch, agregado = EIA.watch.alternar(tk);
      pintarTabla();
      EIA.ui.anunciar(t(agregado ? "dashboard.watch_agregado" : "dashboard.watch_quitado", { ticker: tk }));
      const nuevo = Array.from(document.querySelectorAll("button[data-watch]")).find(x => x.dataset.watch === tk); if (nuevo) nuevo.focus();
    });
  }

  function pintar(datos) {
    D = datos;
    // La vista sale de la URL en cada pintado (también al volver con Atrás o Adelante). Los filtros se leen antes de
    // asentar ?t=: sin parámetros (se llegó desde el menú) valen los últimos guardados
    const f = leerFiltros();
    elegido = EIA.ruta.activo(D.c10.map(a => a.ticker));
    vista.escribir(f);
    EIA.ruta.titulo(elegido);
    enlazar();
    pintarKPIs();
    pintarControles();
    pintarGrafico();
    pintarTabla();
  }

  EIA.modulo({
    id: "dashboard",
    async cargar() {
      const [c10, c03, c02] = await EIA.todos([EIA.datos(ARCHIVO_MERCADO), EIA.datos(ARCHIVO_VELAS), EIA.datos(ARCHIVO_CIERRES)]);
      return { c10, c03, c02 };
    },
    pintar
  });
})(typeof window !== "undefined" ? window : globalThis);
