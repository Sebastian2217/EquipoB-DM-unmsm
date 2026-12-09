/* js/lib/almacen.js — «Dónde se guardan tus datos» (Spec W14 G.4, Cuenta; guía L.5.5). Lógica pura, sin DOM.
   Todo lo que el sitio guarda vive en ESTE navegador (localStorage), con claves que empiezan por «eia_». Aquí se agrupan
   esas claves por concepto, se calcula cuánto ocupan y se arman y validan la exportación y la importación (JSON generado
   en el navegador: no hay servidor ni cuenta). Formato dual: EIALib.almacen y module.exports. */
(function (global) {
  "use strict";
  const L = global.EIALib = global.EIALib || {};

  /** Conceptos que ve la persona, en orden, con sus claves. Lo que empieza por «eia_» y no está aquí cae en «otros». */
  const GRUPOS = [
    ["watchlist", ["eia_watch"]],
    ["alertas", ["eia_alertas", "eia_alertas_real"]],
    ["cartera", ["eia_port", "eia_port_real", "eia_elegido"]],
    ["ordenes", ["eia_ordenes", "eia_ordenes_real"]],
    ["notificaciones", ["eia_notif", "eia_notif_real"]],
    ["recomendaciones", ["eia_reco"]],
    ["perfil", ["eia_perfil"]],
    ["preferencias", ["eia_theme", "eia_lang", "eia_modo", "eia_corte", "eia_zona", "eia_num", "eia_colores", "eia_a11y",
      "eia_lateral", "eia_cinta", "eia_tour", "eia_ficha", "eia_atajos", "eia_voz", "eia_cam", "eia_barrido"]],
    ["vistas", ["eia_filtros", "eia_comparador", "eia_modelos_ocultos", "eia_activo", "eia_migas", "eia_reco_regla"]]
  ];
  const FORMATO = "eia-datos-locales", VERSION = 1;
  /** Límite de una importación: el cupo de localStorage ronda los 5 MB por origen. */
  const MAX_BYTES = 2 * 1024 * 1024;
  const CLAVE_VALIDA = /^eia_[a-z0-9_]{1,40}$/;

  /** Bytes que ocupa una entrada: localStorage guarda texto UTF-16 (2 bytes por unidad), clave y valor. */
  const bytesDe = (clave, texto) => 2 * (String(clave).length + String(texto == null ? "" : texto).length);

  /** Resumen por concepto. entradas = [[clave, textoJSON]] del almacenamiento. Devuelve
      [{id, claves: [presentes], bytes}] en el orden de GRUPOS, más «otros» si hay claves eia_ sin concepto. */
  function resumen(entradas) {
    const propias = entradas.filter(([k]) => String(k).indexOf("eia_") === 0);
    const usadas = new Set(), filas = GRUPOS.map(([id, claves]) => {
      const presentes = propias.filter(([k]) => claves.includes(k));
      presentes.forEach(([k]) => usadas.add(k));
      return { id, claves: presentes.map(([k]) => k), bytes: presentes.reduce((s, [k, v]) => s + bytesDe(k, v), 0) };
    });
    const resto = propias.filter(([k]) => !usadas.has(k));
    if (resto.length) filas.push({ id: "otros", claves: resto.map(([k]) => k), bytes: resto.reduce((s, [k, v]) => s + bytesDe(k, v), 0) });
    return filas;
  }
  /** Claves de un concepto (para borrarlo): las conocidas y, en «otros», las presentes que no tienen concepto. */
  function clavesDe(id, entradas) {
    const g = GRUPOS.find(x => x[0] === id);
    if (g) return g[1].slice();
    const conocidas = new Set(GRUPOS.flatMap(x => x[1]));
    return entradas.map(([k]) => k).filter(k => String(k).indexOf("eia_") === 0 && !conocidas.has(k));
  }

  /** Archivo de exportación: {formato, version, exportado, datos: {clave: valor}}. fecha = instante ISO. */
  function exportar(entradas, fecha) {
    const datos = {};
    for (const [k, v] of entradas) {
      if (String(k).indexOf("eia_") !== 0) continue;
      try { datos[k] = JSON.parse(v); } catch (e) { datos[k] = v; } // un valor que no es JSON se conserva como texto
    }
    return { formato: FORMATO, version: VERSION, exportado: fecha, datos };
  }

  /** Valida un archivo importado (ya leído como texto). Devuelve {ok, error, datos}; error es una clave de texto
      ("json" | "formato" | "version" | "vacio" | "clave" | "tamano") para mostrarla traducida. */
  function validar(texto) {
    if (String(texto || "").length * 2 > MAX_BYTES) return { ok: false, error: "tamano" };
    let obj;
    try { obj = JSON.parse(texto); } catch (e) { return { ok: false, error: "json" }; }
    if (!obj || typeof obj !== "object" || obj.formato !== FORMATO || !obj.datos || typeof obj.datos !== "object" || Array.isArray(obj.datos)) return { ok: false, error: "formato" };
    if (obj.version !== VERSION) return { ok: false, error: "version" };
    const claves = Object.keys(obj.datos);
    if (!claves.length) return { ok: false, error: "vacio" };
    const mala = claves.find(k => !CLAVE_VALIDA.test(k));
    if (mala) return { ok: false, error: "clave", clave: mala.slice(0, 40) };
    return { ok: true, datos: obj.datos, claves };
  }

  L.almacen = { GRUPOS, FORMATO, VERSION, MAX_BYTES, bytesDe, resumen, clavesDe, exportar, validar };
  if (typeof module !== "undefined" && module.exports) module.exports = L.almacen;
})(typeof window !== "undefined" ? window : globalThis);
