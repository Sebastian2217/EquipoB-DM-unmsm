/* Módulo de Noticias y señal de texto (noticias.html) — M1, M2 y M3 del T15.
   Modelo de vista puro (se prueba en Node) + pintado con EIA.ui.tabla.
   Entrada: data_real/t15/11_noticias_calidad.json, 12_senal_texto.json y 18_regla_cuatro_senales.json.
   Ninguna cifra está escrita aquí: se leen de los contratos. */
(function (global) {
  "use strict";
  const comun = global.EIA ? global : require("./common.js");
  const EIA = comun.EIA;
  const ARCHIVOS = ["t15/11_noticias_calidad.json", "t15/12_senal_texto.json", "t15/18_regla_cuatro_senales.json"];

  /* ═════════════ Modelo de vista (puro) ═════════════ */

  /** Cifras de portada del corpus (M1). */
  function corpus(c11) {
    const c = c11.corpus, cob = c11.cobertura || {};
    return {
      documentos: c.documentos, unicos: c.documentos_unicos, repeticion: c.pct_repeticion_global,
      fuentes: c.n_fuentes, fuenteNueva: c.documentos_fuente_nueva, sinActivo: c.sin_activo_asignado,
      menosCubierto: cob.activo_menos_cubierto, minimo: cob.min, maximo: cob.max, mediana: cob.mediana,
      bajaConfianza: (cob.activos_baja_confianza || []).slice()
    };
  }

  /** Filas por activo, de más a menos documentos; el nombre del activo se conserva. */
  function filasActivos(c11) {
    return (c11.tabla_activos || []).slice().sort((a, b) => (b.documentos - a.documentos) || (a.ticker < b.ticker ? -1 : a.ticker > b.ticker ? 1 : 0));
  }

  /** Motores de sentimiento con sus cifras de evaluación (M2). El quinto motor se identifica por su modelo. */
  function motores(c12) {
    const nombres = { vader: "VADER", lm: "Loughran-McDonald", finbert: "FinBERT", llm: "LLM", distilroberta_financiero: "DistilRoBERTa" };
    return Object.entries(c12.motores || {}).map(([clave, m]) => ({
      clave, nombre: nombres[clave] || clave, modelo: m.modelo || null,
      cobertura: m.cobertura, exactitud: m.exactitud, exactitudBalanceada: m.exactitud_balanceada,
      f1: m.f1_macro, sobreTodos: m.exactitud_sobre_todos,
      tiempo: m.ms_documento != null ? m.ms_documento : (m.tiempo_s != null ? m.tiempo_s : null),
      unidadTiempo: m.ms_documento != null ? "ms" : "s"
    }));
  }

  /** Señal de texto por activo, ordenada por probabilidad descendente; solo admite SUBE o BAJA. */
  function senalTexto(c12) {
    return Object.entries(c12.activos || {}).map(([ticker, a]) => {
      if (!EIA.SENALES.includes(a.senal)) throw new Error("Señal no binaria en " + ticker + ": " + a.senal);
      return Object.assign({ ticker }, a);
    }).sort((a, b) => (b.prob_texto - a.prob_texto) || (a.ticker < b.ticker ? -1 : 1));
  }

  /** Ablación: mismas filas y columnas, sin las palabras del activo. */
  function ablacion(c12) { return c12.ablacion || null; }

  /** Regla de cuatro votos: filas, resumen y permutación (M3). */
  function regla(c18) {
    const filas = (c18.filas || []).slice().sort((a, b) => (b.votos4 - a.votos4) || (a.ticker < b.ticker ? -1 : 1));
    return { filas, resumen: c18.resumen, permutacion: c18.permutacion, regla: c18.regla };
  }

  /** Validación prospectiva: el mensaje del contrato manda; no se inventa un resultado. */
  function prospectiva(c12) { return c12.validacion_prospectiva || null; }

  /** Referencias ingenuas: corpus sin deduplicar, clase mayoritaria y regla de tres señales. */
  function referencias(c11, c12, c18) {
    const c = c11.corpus || {}, r = c18.resumen || {}, m = c12.modelo || {};
    const base = Number(m.tasa_base_prueba);
    return {
      corpus: { total: c.documentos, unicos: c.documentos_unicos, extra: (c.documentos || 0) - (c.documentos_unicos || 0) },
      mayoria: Number.isFinite(base) ? Math.max(base, 1 - base) : null,
      regla3: { sube: r.rec3_sube, baja: r.rec3_baja, n: r.activos }
    };
  }

  const Noticias = { corpus, filasActivos, motores, senalTexto, ablacion, regla, prospectiva, referencias, ARCHIVOS };
  if (typeof module !== "undefined" && module.exports) module.exports = Noticias;
  if (typeof document === "undefined") return;
  global.Noticias = Noticias;

  /* ═════════════ Pintado (DOM) ═════════════ */
  const { $ } = comun, esc = EIA.esc, t = (k, p) => EIA.t(k, p);
  const pct = (x, d) => EIA.fmt.pct(Number(x) * 100, d == null ? 1 : d, { signo: false });
  const num = (x, d) => EIA.fmt.num(x, d == null ? 3 : d);
  let D = null, enlazado = false;

  function kpi(rotulo, valor, nota) {
    return `<div class="card kpi"><div class="mut">${esc(rotulo)}</div><div class="v">${esc(valor)}</div>${nota ? `<div class="mut">${esc(nota)}</div>` : ""}</div>`;
  }

  function pintarTarjetas() {
    const c = corpus(D.c11);
    $("#tarjetas").innerHTML = [
      kpi(t("noticias.k_documentos"), EIA.fmt.ent(c.documentos)),
      kpi(t("noticias.k_unicos"), EIA.fmt.ent(c.unicos)),
      kpi(t("noticias.k_repeticion"), pct(c.repeticion)),
      kpi(t("noticias.k_fuentes"), EIA.fmt.ent(c.fuentes)),
      kpi(t("noticias.k_fuente_nueva"), EIA.fmt.ent(c.fuenteNueva)),
      kpi(t("noticias.k_menos_cubierto"), c.menosCubierto || "—", t("noticias.k_rango", { min: EIA.fmt.ent(c.minimo), max: EIA.fmt.ent(c.maximo) }))
    ].join("");
  }

  function pintarActivos() {
    const filas = filasActivos(D.c11);
    EIA.ui.tabla($("#tabla-activos"), {
      id: "tabla-noticias-activos", titulo: t("noticias.activos_caption"),
      filas, claveFila: f => f.ticker, orden: { clave: "documentos", dir: "desc" },
      columnas: [
        { clave: "ticker", titulo: t("comun.activo"), tipo: "texto", ordenable: true, valor: f => f.ticker, fmt: v => esc(v) },
        { clave: "documentos", titulo: t("t15.col_documentos"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "documentos_unicos", titulo: t("t15.col_unicos"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "fuentes", titulo: t("t15.col_fuentes"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "pct_ultimos_7d", titulo: t("noticias.col_ultimos"), tipo: "num", ordenable: true, fmt: v => esc(pct(v)) },
        { clave: "baja_confianza", titulo: t("noticias.col_baja"), tipo: "texto", ordenable: true,
          valor: f => (f.baja_confianza ? 1 : 0),
          fmt: (v, f) => f.baja_confianza
            ? `<span class="chip chip-dn"><span aria-hidden="true">⚠</span> ${esc(t("noticias.baja_si"))}</span>`
            : `<span class="chip chip-up"><span aria-hidden="true">✓</span> ${esc(t("noticias.baja_no"))}</span>` }
      ]
    });
  }

  function pintarCasi() {
    const ejs = (D.c11.ejemplos_casi_duplicados || []).slice(0, 10);
    $("#casi").innerHTML = ejs.length ? `<ul class="lista-casi">${ejs.map(e => `<li><p class="mut">${esc(t("noticias.casi_coseno", { valor: num(e.coseno) }))}</p>
<blockquote><p>${esc(String(e.a).slice(0, 220))}</p></blockquote>
<p class="mut">${esc(t("noticias.casi_fuentes", { a: e.fuente_a, b: e.fuente_b }))}</p></li>`).join("")}</ul>`
      : `<p class="mut">${esc(t("noticias.casi_vacio"))}</p>`;
  }

  function pintarMotores() {
    const filas = motores(D.c12);
    EIA.ui.tabla($("#motores"), {
      id: "tabla-motores", titulo: t("noticias.motores_caption"),
      filas, claveFila: f => f.clave, orden: { clave: "exactitudBalanceada", dir: "desc" },
      columnas: [
        { clave: "nombre", titulo: t("t15.col_motor"), tipo: "texto", ordenable: true, valor: f => f.nombre,
          fmt: (v, f) => esc(v) + (f.modelo ? `<br><span class="mut">${esc(f.modelo)}</span>` : "") },
        { clave: "cobertura", titulo: t("t15.col_cobertura"), tipo: "num", ordenable: true, fmt: v => esc(pct(v)) },
        { clave: "exactitudBalanceada", titulo: t("t15.col_exactitud_bal"), tipo: "num", ordenable: true, fmt: v => esc(pct(v)) },
        { clave: "f1", titulo: t("t15.col_f1"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "tiempo", titulo: t("t15.col_tiempo"), tipo: "num", ordenable: true,
          fmt: (v, f) => (v == null ? "—" : esc(f.unidadTiempo === "ms" ? t("noticias.tiempo_ms", { valor: num(v, 2) }) : t("noticias.tiempo_s", { valor: num(v, 2) }))) }
      ]
    });
  }

  function pintarSenal() {
    const filas = senalTexto(D.c12);
    EIA.ui.tabla($("#senal"), {
      id: "tabla-senal-texto", titulo: t("noticias.senal_caption"),
      filas, claveFila: f => f.ticker, orden: { clave: "prob_texto", dir: "desc" },
      columnas: [
        { clave: "ticker", titulo: t("comun.activo"), tipo: "texto", ordenable: true, valor: f => f.ticker, fmt: v => esc(v) },
        { clave: "prob_texto", titulo: t("t15.col_prob"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.prob(v)) },
        { clave: "n_docs", titulo: t("t15.col_documentos"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "confianza", titulo: t("noticias.col_confianza"), tipo: "texto", ordenable: true, fmt: v => EIA.ui.chipConfianza(v) },
        { clave: "senal", titulo: t("datos.senal.SUBE") + " / " + t("datos.senal.BAJA"), tipo: "texto", ordenable: true, fmt: (v, f) => EIA.ui.chipSenal(v, f.prob_texto) }
      ]
    });
  }

  function pintarAblacion() {
    const a = ablacion(D.c12);
    if (!a) { $("#ablacion").textContent = t("noticias.sin_ablacion"); return; }
    $("#ablacion").innerHTML = `<p>${esc(t("noticias.ablacion_texto", {
      con: num(a.auc_con_palabras), sin: num(a.auc_sin_palabras), delta: num(a.delta_auc),
      train: EIA.fmt.ent(a.n_train), test: EIA.fmt.ent(a.n_test)
    }))}</p><p class="mut">${esc(t("noticias.ablacion_nota"))}</p>`;
  }

  const voto = v => v ? `<span class="chip chip-up"><span aria-hidden="true">▲</span> ${esc(t("datos.senal.SUBE"))}</span>`
    : `<span class="chip chip-dn"><span aria-hidden="true">▼</span> ${esc(t("datos.senal.BAJA"))}</span>`;

  function pintarRegla() {
    const R = regla(D.c18);
    EIA.ui.tabla($("#regla"), {
      id: "tabla-regla-cuatro", titulo: t("noticias.regla_caption"),
      filas: R.filas, claveFila: f => f.ticker, orden: { clave: "apoyo4", dir: "desc" },
      columnas: [
        { clave: "ticker", titulo: t("comun.activo"), tipo: "texto", ordenable: true, valor: f => f.ticker, fmt: v => esc(v) },
        { clave: "clasificadores", titulo: t("noticias.col_clasificadores"), tipo: "texto", ordenable: false, fmt: v => voto(v) },
        { clave: "regresion", titulo: t("noticias.col_regresion"), tipo: "texto", ordenable: false, fmt: v => voto(v) },
        { clave: "tendencia", titulo: t("noticias.col_tendencia"), tipo: "texto", ordenable: false, fmt: v => voto(v) },
        { clave: "texto", titulo: t("noticias.col_texto"), tipo: "texto", ordenable: false, fmt: v => voto(v) },
        { clave: "rec3", titulo: t("noticias.col_rec3"), tipo: "texto", ordenable: true, fmt: v => EIA.ui.chipSenal(v) },
        { clave: "rec4", titulo: t("noticias.col_rec4"), tipo: "texto", ordenable: true, fmt: v => EIA.ui.chipSenal(v) },
        { clave: "apoyo4", titulo: t("noticias.col_apoyo"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "cambia", titulo: t("noticias.col_cambia"), tipo: "texto", ordenable: true, valor: f => (f.cambia ? 1 : 0), fmt: v => esc(v ? t("comun.si") : t("comun.no")) }
      ]
    });
    const p = R.permutacion;
    $("#permutacion").textContent = p ? t("noticias.permutacion_texto", {
      n: EIA.fmt.ent(p.barajadas), cambios: EIA.fmt.ent(p.cambios_reales), media: num(p.media_azar),
      p95: num(p.p95_azar), max: EIA.fmt.ent(p.max_azar), p: num(p.p_valor)
    }) : "";
    $("#regla-lectura").textContent = t("noticias.regla_lectura", { cambios: EIA.fmt.ent((R.resumen || {}).cambios) });
  }

  function pintarProspectiva() {
    const v = prospectiva(D.c12);
    if (!v) { $("#prospectiva").innerHTML = ""; return; }
    $("#prospectiva").innerHTML = `<p>${esc(t("noticias.prospectiva_texto", {
      n: EIA.fmt.ent(v.instantaneas_prospectivas), minimo: EIA.fmt.ent(v.minimo_dias), historial: EIA.fmt.ent(v.dias_historial_retrospectivo)
    }))}</p><p class="mut">${esc(t("noticias.prospectiva_lectura", { minimo: EIA.fmt.ent(v.minimo_dias) }))}</p>`;
  }

  function pintarLimites() {
    $("#limites").innerHTML = ["noticias.limite_1", "noticias.limite_2", "noticias.limite_3"]
      .map(k => `<li>${esc(t(k))}</li>`).join("");
  }

  function pintarReferencias() {
    const r = referencias(D.c11, D.c12, D.c18), partes = [];
    if (r.corpus && Number.isFinite(r.corpus.total) && Number.isFinite(r.corpus.unicos)) {
      partes.push(`<p>${esc(t("noticias.ref_corpus", {
        total: EIA.fmt.ent(r.corpus.total), unicos: EIA.fmt.ent(r.corpus.unicos), extra: EIA.fmt.ent(r.corpus.extra)
      }))}</p>`);
    }
    if (r.mayoria != null) partes.push(`<p>${esc(t("noticias.ref_mayoria", { tasa: pct(r.mayoria) }))}</p>`);
    if (r.regla3 && Number.isFinite(r.regla3.n)) {
      partes.push(`<p>${esc(t("noticias.ref_regla3", {
        sube: EIA.fmt.ent(r.regla3.sube), baja: EIA.fmt.ent(r.regla3.baja), n: EIA.fmt.ent(r.regla3.n)
      }))}</p>`);
    }
    $("#referencias").innerHTML = partes.join("") || `<p class="mut">${esc(t("t15.sin_datos_titulo"))}</p>`;
  }

  function pintar(datos) {
    D = datos;
    if (D.sinDatos) {
      $("#estado").hidden = false;
      $("#estado").innerHTML = EIA.ui.vacio({ icono: "alerta", titulo: t("t15.sin_datos_titulo"), texto: t("t15.sin_datos_texto") });
      ["#tarjetas", "#tabla-activos", "#casi", "#motores", "#senal", "#ablacion", "#regla", "#permutacion", "#regla-lectura", "#referencias", "#prospectiva", "#limites"]
        .forEach(s => { const n = $(s); if (n) n.innerHTML = ""; });
      return;
    }
    $("#estado").hidden = true; $("#estado").innerHTML = "";
    enlazar();
    pintarTarjetas(); pintarActivos(); pintarCasi(); pintarMotores(); pintarSenal();
    pintarAblacion(); pintarRegla(); pintarReferencias(); pintarProspectiva(); pintarLimites();
  }

  function enlazar() { enlazado = true; }

  EIA.modulo({
    id: "noticias",
    fuente: "t15",
    async cargar() {
      try {
        const [c11, c12, c18] = await EIA.todos(ARCHIVOS.map(a => EIA.datos(a, { modo: "real" })));
        return { c11, c12, c18 };
      } catch (e) {
        return { sinDatos: true, error: e };
      }
    },
    pintar
  });
})(typeof window !== "undefined" ? window : globalThis);
