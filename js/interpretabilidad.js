/* Módulo de Interpretabilidad (interpretabilidad.html) — T14 del T15.
   Coeficientes estandarizados, razón de momios e importancia por permutación frente a dos
   referencias ingenuas. Entrada: t15/17_interpretabilidad.json. */
(function (global) {
  "use strict";
  const comun = global.EIA ? global : require("./common.js");
  const EIA = comun.EIA;
  const ARCHIVO = "t15/17_interpretabilidad.json";

  /* ═════════════ Modelo de vista (puro) ═════════════ */

  /** Coeficientes ordenados por valor absoluto: los que más pesan primero. */
  function coeficientes(d) {
    return (d.coeficientes || []).slice().sort((a, b) => Math.abs(b.coeficiente) - Math.abs(a.coeficiente));
  }

  /** Importancias por permutación ordenadas de mayor a menor (pueden ser negativas). */
  function importancias(d) {
    return (d.coeficientes || []).slice().sort((a, b) => b.importancia_permutacion - a.importancia_permutacion);
  }

  function referencias(d) {
    const r = d.referencia_ingenuas || {}, salida = [];
    if (r.siempre_sube) salida.push(Object.assign({ nombre: "siempre_sube" }, r.siempre_sube));
    if (r.momento_20_positivo) salida.push(Object.assign({ nombre: "momento_20_positivo" }, r.momento_20_positivo));
    return salida;
  }

  const Interpretabilidad = { coeficientes, importancias, referencias, ARCHIVO };
  if (typeof module !== "undefined" && module.exports) module.exports = Interpretabilidad;
  if (typeof document === "undefined") return;
  global.Interpretabilidad = Interpretabilidad;

  /* ═════════════ Pintado (DOM) ═════════════ */
  const { $ } = comun, esc = EIA.esc, t = (k, p) => EIA.t(k, p);
  const num = (x, d) => EIA.fmt.num(x, d == null ? 4 : d);
  const pct = (x, d) => EIA.fmt.pct(Number(x) * 100, d == null ? 1 : d, { signo: false });
  let D = null;

  function kpi(rotulo, valor) {
    return `<div class="card kpi"><div class="mut">${esc(rotulo)}</div><div class="v">${esc(valor)}</div></div>`;
  }

  function pintarTarjetas() {
    const m = D.c17.metricas || {}, s = D.c17.muestra || {};
    $("#tarjetas").innerHTML = [
      kpi(t("t15.col_auc"), num(m.auc)),
      kpi(t("t15.col_exactitud"), pct(m.exactitud)),
      kpi(t("t15.col_exactitud_bal"), pct(m.exactitud_balanceada)),
      kpi(t("interpretabilidad.k_filas"), EIA.fmt.ent(s.filas)),
      kpi(t("interpretabilidad.k_train"), EIA.fmt.ent(s.train)),
      kpi(t("interpretabilidad.k_test"), EIA.fmt.ent(s.test)),
      kpi(t("interpretabilidad.k_corte"), EIA.fmt.fecha((D.c17.metodo || {}).fecha_corte))
    ].join("");
  }

  function pintarCoeficientes() {
    const filas = coeficientes(D.c17);
    EIA.ui.grafico($("#coef-grafico"), {
      id: "graf-coeficientes", titulo: t("interpretabilidad.coef_titulo"), alto: 380,
      resumen: () => t("interpretabilidad.coef_resumen", { n: EIA.fmt.ent(filas.length), mayor: filas.length ? filas[0].caracteristica : "" }),
      opciones: () => ({
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
        grid: { left: 110, right: 32, top: 16, bottom: 32 },
        xAxis: { type: "value", name: t("interpretabilidad.coef_eje") },
        yAxis: { type: "category", data: filas.map(f => f.caracteristica), inverse: true },
        series: [{ type: "bar", data: filas.map(f => f.coeficiente), barMaxWidth: 18 }]
      }),
      tabla: () => ({
        id: "tabla-coeficientes", titulo: t("interpretabilidad.coef_caption"),
        filas, claveFila: f => f.caracteristica, orden: { clave: "coeficiente", dir: "desc" },
        columnas: [
          { clave: "caracteristica", titulo: t("t15.col_caracteristica"), tipo: "texto", ordenable: true, fmt: v => esc(v) },
          { clave: "coeficiente", titulo: t("t15.col_coef"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
          { clave: "razon_momios", titulo: t("t15.col_razon"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) }
        ]
      })
    });
  }

  function pintarImportancias() {
    const filas = importancias(D.c17);
    const etiquetas = filas.map(f => `${f.caracteristica} ± ${EIA.fmt.num(f.importancia_sd, 4)}`);
    EIA.ui.grafico($("#imp-grafico"), {
      id: "graf-importancias", titulo: t("interpretabilidad.imp_titulo"), alto: 380,
      resumen: () => t("interpretabilidad.imp_resumen", { n: EIA.fmt.ent(filas.length) }),
      opciones: () => ({
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
        grid: { left: 150, right: 32, top: 16, bottom: 32 },
        xAxis: { type: "value", name: t("interpretabilidad.imp_eje") },
        yAxis: { type: "category", data: etiquetas, inverse: true },
        series: [{ type: "bar", data: filas.map(f => f.importancia_permutacion), barMaxWidth: 18 }]
      }),
      tabla: () => ({
        id: "tabla-importancias", titulo: t("interpretabilidad.imp_caption"),
        filas, claveFila: f => f.caracteristica, orden: { clave: "importancia_permutacion", dir: "desc" },
        columnas: [
          { clave: "caracteristica", titulo: t("t15.col_caracteristica"), tipo: "texto", ordenable: true, fmt: v => esc(v) },
          { clave: "importancia_permutacion", titulo: t("t15.col_importancia"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
          { clave: "importancia_sd", titulo: t("t15.col_sd"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) }
        ]
      })
    });
  }

  function pintarReferencias() {
    const filas = referencias(D.c17);
    EIA.ui.tabla($("#referencias"), {
      id: "tabla-referencias-interpretabilidad", titulo: t("interpretabilidad.referencias_caption"),
      filas, claveFila: f => f.nombre, orden: null,
      columnas: [
        { clave: "nombre", titulo: t("t15.col_modelo"), tipo: "texto",
          fmt: v => esc(t("interpretabilidad.ref_" + (v === "siempre_sube" ? "siempre" : "momento"))) },
        { clave: "auc", titulo: t("t15.col_auc"), tipo: "num", fmt: v => esc(num(v)) },
        { clave: "exactitud", titulo: t("t15.col_exactitud"), tipo: "num", fmt: v => esc(pct(v)) },
        { clave: "exactitud_balanceada", titulo: t("t15.col_exactitud_bal"), tipo: "num", fmt: v => esc(pct(v)) }
      ]
    });
  }

  function pintarMetodo() {
    const m = D.c17.metodo || {};
    $("#metodo").innerHTML = `<p>${esc(t("interpretabilidad.metodo_texto", {
      modelo: m.modelo || "", horizonte: EIA.fmt.ent(m.horizonte_sesiones), ventana: EIA.fmt.ent(m.ventana_caracteristicas),
      division: m.division || "", corte: EIA.fmt.fecha(m.fecha_corte), regla: m.sin_mirar_el_futuro || ""
    }))}</p><p class="mut">${esc(t("interpretabilidad.escala_nota"))}</p><p class="mut">${esc(t("interpretabilidad.metodo_nota"))}</p>`;
  }

  function pintarLectura() {
    const m = D.c17.metricas || {}, base = (D.c17.referencia_ingenuas || {}).siempre_sube || {};
    $("#lectura").innerHTML = `<li>${esc(t("interpretabilidad.lectura_texto", {
      auc: num(m.auc), ex: pct(m.exactitud), base: pct(base.exactitud)
    }))}</li>`;
  }

  function pintar(datos) {
    D = datos;
    if (D.sinDatos) {
      $("#estado").hidden = false;
      $("#estado").innerHTML = EIA.ui.vacio({ icono: "alerta", titulo: t("t15.sin_datos_titulo"), texto: t("t15.sin_datos_texto") });
      ["#tarjetas", "#coef-grafico", "#imp-grafico", "#referencias", "#metodo", "#lectura"].forEach(s => { const n = $(s); if (n) n.innerHTML = ""; });
      return;
    }
    $("#estado").hidden = true; $("#estado").innerHTML = "";
    pintarTarjetas(); pintarCoeficientes(); pintarImportancias(); pintarReferencias(); pintarMetodo(); pintarLectura();
  }

  EIA.modulo({
    id: "interpretabilidad",
    fuente: "t15",
    async cargar() {
      try { return { c17: await EIA.datos(ARCHIVO, { modo: "real" }) }; }
      catch (e) { return { sinDatos: true, error: e }; }
    },
    pintar
  });
})(typeof window !== "undefined" ? window : globalThis);
