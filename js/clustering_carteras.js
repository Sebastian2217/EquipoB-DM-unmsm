/* Módulo de Clustering de carteras (clustering_carteras.html) — M4 del T15.
   Recalcula en el navegador el agrupamiento y las métricas desde la matriz real 04 y las
   compara con t15/13 con tolerancia 1e-6. Si algo difiere, se muestra y se avisa.
   La fórmula vive en js/lib/t15.js para no duplicarla entre la página y las pruebas. */
(function (global) {
  "use strict";
  const comun = global.EIA ? global : require("./common.js");
  const EIA = comun.EIA;
  const T15 = global.T15 || require("./lib/t15.js");
  const ARCHIVOS = ["t15/13_clustering_carteras.json", "04_matriz_correlacion_covarianza.json",
    "08_portafolios_3_niveles_riesgo.json", "07_optimizador_markowitz_nsga.json"];

  /* ═════════════ Modelo de vista (puro) ═════════════ */

  /** Pesos de cada cartera: primero los que genera el sistema; si falta una, los publicados. */
  function pesosDe(nombre, base, c13) {
    return base[nombre] || ((c13.carteras || {})[nombre] || {}).pesos_usados || null;
  }

  /** Recalcula las cinco carteras y compara con el contrato. Devuelve filas listas para pintar. */
  function recalcular(c13, c04, c08, c07) {
    const corte = Number((c13.contrato || {}).corte), tol = Number((c13.contrato || {}).tolerancia) || 1e-6;
    const base = T15.carterasBase(c04.tickers, c08, c07);
    return Object.keys(c13.carteras || {}).map(nombre => {
      const pesos = pesosDe(nombre, base, c13);
      let calc = null;
      try { calc = pesos ? T15.metricasCartera(pesos, c04.tickers, c04.correlacion, c04.covarianza_anual, corte) : null; }
      catch (e) { calc = null; }
      const dif = calc ? T15.compararMetricas(calc, c13.carteras[nombre], tol) : [{ campo: "cartera", navegador: null, archivo: null, diferencia: null }];
      return { nombre, pesos, calc, dif, publicado: c13.carteras[nombre], coincide: dif.length === 0 };
    });
  }

  /** Filas de la tabla principal (métricas publicadas). */
  function filasCarteras(c13) {
    return Object.entries(c13.carteras || {}).map(([nombre, m]) => Object.assign({ nombre }, m));
  }

  /** Filas de sensibilidad al corte, con el nombre de la cartera. */
  function filasSensibilidad(c13) { return (c13.sensibilidad_corte || []).slice(); }

  /** Cartera que más y que menos peso concentra en sus dos mayores grupos. */
  function concentracion(c13) {
    const filas = Object.entries(c13.carteras || {}).map(([nombre, m]) => ({ nombre, peso: Number(m.peso_2_mayores) }))
      .filter(f => Number.isFinite(f.peso));
    if (!filas.length) return null;
    return {
      peor: filas.reduce((a, b) => (b.peso > a.peso ? b : a)),
      mejor: filas.reduce((a, b) => (b.peso < a.peso ? b : a))
    };
  }

  const ClusteringCarteras = { recalcular, filasCarteras, filasSensibilidad, concentracion, pesosDe, ARCHIVOS };
  if (typeof module !== "undefined" && module.exports) module.exports = ClusteringCarteras;
  if (typeof document === "undefined") return;
  global.ClusteringCarteras = ClusteringCarteras;

  /* ═════════════ Pintado (DOM) ═════════════ */
  const { $ } = comun, esc = EIA.esc, t = (k, p) => EIA.t(k, p);
  const num = (x, d) => EIA.fmt.num(x, d == null ? 3 : d);
  const pct = (x, d) => EIA.fmt.pct(Number(x) * 100, d == null ? 1 : d, { signo: false });
  let D = null, R = null, enlazado = false;

  const estado = (ok) => ok
    ? `<span class="chip chip-up"><span aria-hidden="true">✓</span> ${esc(t("clustering_carteras.coincide"))}</span>`
    : `<span class="chip chip-dn"><span aria-hidden="true">⚠</span> ${esc(t("clustering_carteras.difiere"))}</span>`;

  function recalcularYpintar() {
    R = recalcular(D.c13, D.c04, D.c08, D.c07);
    const mal = R.filter(r => !r.coincide), tol = (D.c13.contrato || {}).tolerancia;
    const caja = $("#recalculo-caja");
    let html = mal.length === 0
      ? `<p>${esc(t("clustering_carteras.recalculo_ok", { n: EIA.fmt.ent(R.length), tol: num(tol, 6) }))}</p>`
      : `<p class="nota-error">${esc(t("clustering_carteras.recalculo_dif", { n: EIA.fmt.ent(mal.length), tol: num(tol, 6) }))}</p>`;
    html += `<div id="tabla-recalculo"></div>`;
    caja.innerHTML = html;
    EIA.ui.tabla($("#tabla-recalculo"), {
      id: "tabla-recalculo-carteras", titulo: t("clustering_carteras.recalculo_caption"),
      filas: R, claveFila: f => f.nombre, orden: null,
      columnas: [
        { clave: "nombre", titulo: t("clustering_carteras.col_cartera"), tipo: "texto", fmt: v => esc(v) },
        { clave: "encN", titulo: t("clustering_carteras.col_enc_navegador"), tipo: "num", valor: f => f.calc ? f.calc.ENC : null, fmt: v => esc(v == null ? "—" : num(v)) },
        { clave: "encA", titulo: t("clustering_carteras.col_enc_archivo"), tipo: "num", valor: f => f.publicado.ENC, fmt: v => esc(num(v)) },
        { clave: "dosN", titulo: t("clustering_carteras.col_dos_navegador"), tipo: "num", valor: f => f.calc ? f.calc.peso_2_mayores : null, fmt: v => esc(v == null ? "—" : pct(v)) },
        { clave: "dosA", titulo: t("clustering_carteras.col_dos_archivo"), tipo: "num", valor: f => f.publicado.peso_2_mayores, fmt: v => esc(pct(v)) },
        { clave: "drN", titulo: t("clustering_carteras.col_dr_navegador"), tipo: "num", valor: f => f.calc ? f.calc.DR : null, fmt: v => esc(v == null ? "—" : num(v)) },
        { clave: "drA", titulo: t("clustering_carteras.col_dr_archivo"), tipo: "num", valor: f => f.publicado.DR, fmt: v => esc(num(v)) },
        { clave: "coincide", titulo: t("clustering_carteras.col_estado"), tipo: "texto", valor: f => (f.coincide ? 1 : 0), fmt: v => estado(!!v) }
      ]
    });
    if (mal.length) {
      const detalle = mal.flatMap(r => r.dif.map(d => ({ cartera: r.nombre, campo: d.campo, navegador: d.navegador, archivo: d.archivo })));
      const cajaDetalle = document.createElement("div");
      caja.appendChild(cajaDetalle);
      EIA.ui.tabla(cajaDetalle, {
        id: "tabla-diferencias-carteras", titulo: t("clustering_carteras.diferencias_caption"),
        filas: detalle, claveFila: f => f.cartera + "|" + f.campo, orden: null,
        columnas: [
          { clave: "cartera", titulo: t("clustering_carteras.col_cartera"), tipo: "texto", fmt: v => esc(v) },
          { clave: "campo", titulo: t("clustering_carteras.col_campo"), tipo: "texto", fmt: v => esc(v) },
          { clave: "navegador", titulo: t("clustering_carteras.col_navegador"), tipo: "num", fmt: v => esc(v == null ? "—" : String(v)) },
          { clave: "archivo", titulo: t("clustering_carteras.col_archivo"), tipo: "num", fmt: v => esc(v == null ? "—" : String(v)) }
        ]
      });
    }
    EIA.ui.anunciar(mal.length === 0 ? t("clustering_carteras.recalculo_ok_anuncio") : t("clustering_carteras.recalculo_dif_anuncio", { n: EIA.fmt.ent(mal.length) }));
  }

  function pintarTabla() {
    const filas = filasCarteras(D.c13);
    EIA.ui.tabla($("#tabla-carteras"), {
      id: "tabla-carteras-sistema", titulo: t("clustering_carteras.tabla_caption"),
      filas, claveFila: f => f.nombre, orden: { clave: "ENC", dir: "desc" },
      columnas: [
        { clave: "nombre", titulo: t("clustering_carteras.col_cartera"), tipo: "texto", ordenable: true, fmt: v => esc(v) },
        { clave: "activos", titulo: t("t15.col_activos"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "grupos", titulo: t("t15.col_grupos"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "ENC", titulo: t("t15.col_enc"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "peso_mayor_grupo", titulo: t("t15.col_mayor"), tipo: "num", ordenable: true, fmt: v => esc(pct(v)) },
        { clave: "peso_2_mayores", titulo: t("t15.col_dos"), tipo: "num", ordenable: true, fmt: v => esc(pct(v)) },
        { clave: "DR", titulo: t("t15.col_dr"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "corr_media_pond", titulo: t("t15.col_corr_media"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "cofenetica", titulo: t("t15.col_cofenetica"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "silueta", titulo: t("t15.col_silueta"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "volatilidad_anual_pct", titulo: t("t15.col_vol"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.pct(v, 2, { signo: false })) }
      ]
    });
  }

  function pintarGrupos() {
    const partes = filasCarteras(D.c13).map(c => {
      const grupos = c.detalle_grupos || [], pesos = c.pesos_usados || {};
      const lista = grupos.map((g, i) => {
        const peso = g.reduce((s, tk) => s + Number(pesos[tk] || 0), 0);
        return `<li><strong>${esc(t("clustering_carteras.grupo_n", { n: EIA.fmt.ent(i + 1) }))}</strong> <span class="mut">${esc(t("clustering_carteras.grupo_peso", { peso: pct(peso) }))}</span><p>${g.map(x => esc(x)).join(", ")}</p></li>`;
      }).join("");
      return `<details><summary>${esc(c.nombre)}</summary><ul class="lista-grupos">${lista}</ul></details>`;
    });
    $("#grupos").innerHTML = partes.join("");
  }

  function pintarSensibilidad() {
    const filas = filasSensibilidad(D.c13);
    EIA.ui.tabla($("#sensibilidad"), {
      id: "tabla-sensibilidad-carteras", titulo: t("clustering_carteras.sensibilidad_caption"),
      filas, claveFila: f => f.cartera + "|" + f.corte, orden: { clave: "corte", dir: "asc" },
      columnas: [
        { clave: "corte", titulo: t("t15.col_corte"), tipo: "num", ordenable: true, fmt: v => esc(num(v, 1)) },
        { clave: "cartera", titulo: t("clustering_carteras.col_cartera"), tipo: "texto", ordenable: true, fmt: v => esc(v) },
        { clave: "grupos", titulo: t("t15.col_grupos"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "ENC", titulo: t("t15.col_enc"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "peso_mayor_grupo", titulo: t("t15.col_mayor"), tipo: "num", ordenable: true, fmt: v => esc(pct(v)) },
        { clave: "peso_2_mayores", titulo: t("t15.col_dos"), tipo: "num", ordenable: true, fmt: v => esc(pct(v)) },
        { clave: "DR", titulo: t("t15.col_dr"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) }
      ]
    });
  }

  function pintarReferencia() {
    const q = D.c13.quinta_cartera || {};
    $("#referencia").innerHTML = `<p>${esc(t("clustering_carteras.ref_texto", { nombre: q.nombre || "" }))}</p>
<p class="mut">${esc(t("clustering_carteras.ref_lectura"))}</p>`;
  }

  function pintarLectura() {
    const c = concentracion(D.c13);
    $("#lectura").innerHTML = c
      ? `<li>${esc(t("clustering_carteras.lectura_texto", {
        peor: c.peor.nombre, peso: pct(c.peor.peso), mejor: c.mejor.nombre, peso_mejor: pct(c.mejor.peso)
      }))}</li>`
      : "";
  }

  function descargar() {
    const informe = {
      fecha: D.c13.fecha, corte: (D.c13.contrato || {}).corte, tolerancia: (D.c13.contrato || {}).tolerancia,
      carteras: R.map(r => ({
        nombre: r.nombre, coincide: r.coincide, navegador: r.calc ? {
          ENC: r.calc.ENC, peso_mayor_grupo: r.calc.peso_mayor_grupo, peso_2_mayores: r.calc.peso_2_mayores,
          DR: r.calc.DR, corr_media_pond: r.calc.corr_media_pond, cofenetica: r.calc.cofenetica,
          silueta: r.calc.silueta, volatilidad_anual_pct: r.calc.volatilidad_anual_pct
        } : null,
        archivo: r.publicado, diferencias: r.dif
      }))
    };
    const blob = new Blob([JSON.stringify(informe, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = `reporte_carteras_${D.c13.fecha}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    EIA.ui.anunciar(t("clustering_carteras.descarga_lista"));
  }

  /** Lleva a la tabla comparativa y anuncia qué cartera concentra más. */
  function comparar() {
    const caja = document.getElementById("tabla-carteras");
    if (!caja) return;
    const cap = caja.querySelector("caption");
    if (cap) {
      cap.setAttribute("tabindex", "-1");
      cap.focus({ preventScroll: true });
    }
    caja.scrollIntoView({ block: "start" });
    const c = concentracion(D.c13);
    EIA.ui.anunciar(c ? t("clustering_carteras.comparar_anuncio", { cartera: c.peor.nombre }) : t("clustering_carteras.comparar"));
  }

  function enlazar() {
    if (enlazado) return;
    enlazado = true;
    $("#btn-recalcular").addEventListener("click", () => { recalcularYpintar(); });
    const btnComparar = $("#btn-comparar");
    if (btnComparar) btnComparar.addEventListener("click", () => { comparar(); });
    $("#btn-descargar").addEventListener("click", () => { if (R) descargar(); });
  }

  function pintar(datos) {
    D = datos;
    if (D.sinDatos) {
      $("#estado").hidden = false;
      $("#estado").innerHTML = EIA.ui.vacio({ icono: "alerta", titulo: t("t15.sin_datos_titulo"), texto: t("t15.sin_datos_texto") });
      ["#recalculo-caja", "#tabla-carteras", "#grupos", "#sensibilidad", "#referencia", "#lectura"].forEach(s => { const n = $(s); if (n) n.innerHTML = ""; });
      return;
    }
    $("#estado").hidden = true; $("#estado").innerHTML = "";
    enlazar();
    recalcularYpintar(); pintarTabla(); pintarGrupos(); pintarSensibilidad(); pintarReferencia(); pintarLectura();
  }

  EIA.modulo({
    id: "clustering_carteras",
    fuente: "t15",
    async cargar() {
      try {
        const [c13, c04, c08, c07] = await EIA.todos(ARCHIVOS.map(a => EIA.datos(a, { modo: "real" })));
        return { c13, c04, c08, c07 };
      } catch (e) { return { sinDatos: true, error: e }; }
    },
    pintar
  });
})(typeof window !== "undefined" ? window : globalThis);
