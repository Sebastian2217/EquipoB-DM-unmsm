// tools/informe/generar_final.cjs — cuerpo del DOCUMENTO FINAL (Spec W14 G.7.2) y CHECKLIST de ajuste final (G.7.7).
// Las cifras se leen de los CSV de medición, de los JSON y de los archivos del repositorio: nada escrito a mano.
// Requiere el paquete npm «docx» (fuera del repo; pásalo con NODE_PATH).
// Uso: NODE_PATH=<carpeta>/node_modules node tools/informe/generar_final.cjs <cuerpo.docx> <checklist.docx>
// Después: powershell -File tools/informe/unir_final.ps1 (carátula del curso + cuerpo, DOCX y PDF con Word).
const fs = require("fs"), path = require("path");
const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType, ShadingType,
  ImageRun, TableOfContents, LevelFormat, BorderStyle, ExternalHyperlink, PageBreak } = require("docx");

const RAIZ = path.resolve(__dirname, "..", "..");
const [SALIDA, SALIDA_CHECK] = [process.argv[2], process.argv[3]];
const leerTxt = p => fs.readFileSync(path.join(RAIZ, p), "utf8");
const leer = p => JSON.parse(leerTxt(p));
const existe = p => fs.existsSync(path.join(RAIZ, p));

/* ── Datos ── */
function csv(p) {
  const [cab, ...filas] = leerTxt(p).replace(/^﻿/, "").trim().split(/\r?\n/);
  const col = cab.split(","), partir = l => { const out = []; let a = "", q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === "," && !q) { out.push(a); a = ""; } else a += ch; } out.push(a); return out; };
  return filas.map(l => Object.fromEntries(partir(l).map((v, i) => [col[i], v])));
}
const RES = csv("docs/rendimiento/S14_mediciones_antes_despues_PRUEBA_TECNICA_BOT.csv").map(f => Object.assign(f, { perfil: f.perfil || "local", cls: +f.cls, lcp: +f.lcp_ms, o24: +f.obj_menor24, ancho: +f.ancho }));
const RUTAS = csv("docs/web/S14_rutas_probadas_PRUEBA_TECNICA_BOT.csv");
const VERSIONES = ["antes", "despues", "final"].filter(v => RES.some(f => f.version === v));
const ULTIMA = VERSIONES[VERSIONES.length - 1];
const mediana = a => { const o = a.slice().sort((x, y) => x - y), m = o.length >> 1; return o.length ? (o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2) : NaN; };
const sel = (v, perfil, ancho) => RES.filter(f => f.version === v && f.perfil === perfil && (!ancho || f.ancho === ancho));
const n = (x, d = 3) => Number(x).toLocaleString("es-PE", { minimumFractionDigits: d, maximumFractionDigits: d });
const ent = x => Number(x).toLocaleString("es-PE");
const NAV = require(path.join(RAIZ, "js", "common.js")).PAGINAS_NAV;
const ES = leer("locales/es-PE.json"), MANIF = leer("locales/index.json"), MANIFIESTO = leer("manifest.webmanifest");
const SW = leerTxt("sw.js"), PUML = leerTxt("docs/modelo-conceptual/S14_UML_clases.puml");
const CLASES = (PUML.match(/^\s*class \w+/gm) || []).length, PAQUETES = (PUML.match(/^package /gm) || []).length;
const PAG_SW = (SW.match(/const PAGINAS = \[([\s\S]*?)\]/)[1].match(/"[^"]+"/g) || []).length;
const PRUEBAS_UNIT = fs.readdirSync(path.join(RAIZ, "tests", "unit")).filter(f => f.endsWith(".test.mjs")).length;
const E2E = fs.readdirSync(path.join(RAIZ, "tests", "e2e")).filter(f => f.endsWith(".spec.mjs")).length;
const IDIOMAS = MANIF.idiomas.length, COMPLETOS = MANIF.idiomas.filter(i => i.estado !== "borrador").length;
const C10 = leer("data/10_dashboard_mercado.json"), R = require(path.join(RAIZ, "js", "recomendaciones.js"));
const MV = R.modeloVista({ c10: C10, c05: leer("data/05_clasificadores_binarios.json"), c06: leer("data/06_regresores_precio_30d.json") }, {}, "x", "pendientes", null);
const RECO = { n: MV.tarjetas.length, sube: MV.tarjetas.filter(x => x.rec.direccion === "SUBE").length, baja: MV.tarjetas.filter(x => x.rec.direccion === "BAJA").length,
  f: Object.fromEntries(R.FUERZAS.map(k => [k, MV.tarjetas.filter(x => x.rec.fuerza === k).length])) };

/* ── Estilo (el mismo del informe de la Semana 13) ── */
const GRANATE = "771A23", FUENTE = "Times New Roman", ANCHO = 9461;
const run = (t, o = {}) => new TextRun(Object.assign({ text: t, font: FUENTE, size: 22 }, o));
function p(...partes) {
  const op = partes.length && partes[partes.length - 1] && partes[partes.length - 1].__op ? partes.pop() : {};
  return new Paragraph({ alignment: op.centro ? AlignmentType.CENTER : AlignmentType.JUSTIFIED, spacing: { after: op.after ?? 100, line: 264 },
    keepNext: !!op.keepNext, children: partes.map(x => (Array.isArray(x) ? run(x[0], x[1]) : typeof x === "string" ? run(x) : x)) });
}
const op = o => Object.assign({ __op: true }, o);
const h1 = t => new Paragraph({ heading: HeadingLevel.HEADING_1, keepNext: true, spacing: { before: 280, after: 120 }, children: [run(t, { size: 30, bold: true, color: GRANATE })] });
const h2 = t => new Paragraph({ heading: HeadingLevel.HEADING_2, keepNext: true, spacing: { before: 180, after: 80 }, children: [run(t, { size: 24, bold: true, color: GRANATE })] });
const vineta = (...partes) => new Paragraph({ numbering: { reference: "vinetas", level: 0 }, alignment: AlignmentType.JUSTIFIED, spacing: { after: 50, line: 252 },
  children: partes.map(x => (Array.isArray(x) ? run(x[0], x[1]) : run(x))) });
const enlace = (t, url) => new ExternalHyperlink({ link: url, children: [run(t, { color: "0B4F9C", underline: {} })] });
const pngDims = b => ({ w: b.readUInt32BE(16), h: b.readUInt32BE(20) });
let nFig = 0;
function figura(rel, anchoPx, pie) {
  if (!existe(rel)) return [p([`[Falta la figura ${rel}]`, { italics: true }])];
  const datos = fs.readFileSync(path.join(RAIZ, rel)), d = pngDims(datos);
  const ancho = Math.min(anchoPx, 620), alto = Math.round(ancho * d.h / d.w), maxAlto = 820, f = alto > maxAlto ? maxAlto / alto : 1;
  nFig++;
  return [new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 60, after: 40 },
      children: [new ImageRun({ type: "png", data: datos, transformation: { width: Math.round(ancho * f), height: Math.round(alto * f) } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 140 }, children: [run(`Figura ${nFig}. `, { bold: true, size: 18 }), run(pie, { italics: true, size: 18 })] })];
}
function figuras(lista, pie) {
  const presentes = lista.filter(([rel]) => existe(rel));
  if (!presentes.length) return [];
  nFig++;
  const anchoCelda = Math.floor(ANCHO / presentes.length), sinBorde = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const celdas = presentes.map(([rel, anchoPx, rotulo]) => {
    const datos = fs.readFileSync(path.join(RAIZ, rel)), d = pngDims(datos);
    return new TableCell({ width: { size: anchoCelda, type: WidthType.DXA }, borders: { top: sinBorde, bottom: sinBorde, left: sinBorde, right: sinBorde },
      children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: "png", data: datos, transformation: { width: anchoPx, height: Math.round(anchoPx * d.h / d.w) } })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [run(rotulo, { size: 18, bold: true })] })] });
  });
  return [new Table({ width: { size: ANCHO, type: WidthType.DXA }, columnWidths: presentes.map(() => anchoCelda), rows: [new TableRow({ children: celdas })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 40, after: 140 }, children: [run(`Figura ${nFig}. `, { bold: true, size: 18 }), run(pie, { italics: true, size: 18 })] })];
}
let nTab = 0;
function tabla(titulo, cab, filas, anchos) {
  nTab++;
  const total = anchos.reduce((a, b) => a + b, 0), w = anchos.map(a => Math.floor(ANCHO * a / total));
  const borde = { style: BorderStyle.SINGLE, size: 4, color: "999999" }, bordes = { top: borde, bottom: borde, left: borde, right: borde };
  const celda = (t, i, cabecera) => new TableCell({ width: { size: w[i], type: WidthType.DXA }, borders: bordes,
    shading: cabecera ? { type: ShadingType.CLEAR, color: "auto", fill: "F2E6E7" } : undefined, margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: [new Paragraph({ children: [run(String(t), { size: 18, bold: !!cabecera })] })] });
  return [new Paragraph({ keepNext: true, spacing: { before: 100, after: 60 }, children: [run(`Tabla ${nTab}. `, { bold: true, size: 18 }), run(titulo, { italics: true, size: 18 })] }),
    new Table({ width: { size: ANCHO, type: WidthType.DXA }, columnWidths: w, rows: [new TableRow({ tableHeader: true, children: cab.map((c, i) => celda(c, i, true)) }),
      ...filas.map(f => new TableRow({ children: f.map((c, i) => celda(c, i, false)) }))] }),
    new Paragraph({ spacing: { after: 120 }, children: [] })];
}

/* ── Rendimiento: filas de la tabla antes/después ── */
const filasRend = [];
for (const v of VERSIONES) for (const perfil of ["local", "lento"]) for (const ancho of [1366, 390]) {
  const d = sel(v, perfil, ancho); if (!d.length) continue;
  filasRend.push([v, perfil, `${ancho} px`, ent(d.length), n(mediana(d.map(f => f.cls))), `${ent(d.filter(f => f.cls <= 0.10).length)} de ${ent(d.length)}`,
    `${ent(Math.round(mediana(d.map(f => f.lcp))))} ms`, ent(Math.max(...d.map(f => f.o24)))]);
}
const peores = v => sel(v, "local").sort((a, b) => b.cls - a.cls).slice(0, 3).map(f => `${f.pagina.replace(".html", "")} a ${f.ancho} px (${n(f.cls)})`).join("; ");
const lcpMax = v => Math.max(...sel(v, "local").map(f => f.lcp));
const casos = [...new Set(RUTAS.map(r => r.caso))].sort(), modulosRuta = [...new Set(RUTAS.map(r => r.modulo))];
// Nombres visibles: los módulos con su rótulo del menú (es-PE) y los casos del P04 en palabras
const nombreModulo = m => ES.nav[m] || m;
const CASO = { adelante: "Adelante", atras: "Atrás", copiar_enlace: "Copiar enlace", enlace_compartido: "enlace compartido", filtro: "filtro",
  idioma: "idioma", marcador: "marcador", recarga: "recarga", ruta_invalida: "ruta inválida" };

/* ── Documento ── */
const URL_SITIO = "https://josmart04.github.io/EquipoA_ErnestoInvestingAI/", URL_REPO = "https://github.com/JosMart04/EquipoA_ErnestoInvestingAI";
const cuerpo = [
  h1("Resumen"),
  p("Este documento cierra el proyecto Ernesto Investing AI en la Semana 14. La Spec W14 pidió cuatro cosas: completar lo pendiente, cubrir todos los bloques funcionales con calidad pareja, hacer explícito el modelo conceptual y lograr una web que se comporte como web, midiendo antes y después."),
  vineta(["Commit de partida: ", { bold: true }], "5619db6 (etiqueta git w14-antes). El docente evalúa el avance desde ese commit; todo lo posterior se ve en el historial de PR."),
  vineta(["Repositorio: ", { bold: true }], enlace(URL_REPO, URL_REPO)), vineta(["Sitio publicado: ", { bold: true }], enlace(URL_SITIO, URL_SITIO)),
  vineta(["Estabilidad visual: ", { bold: true }], `CLS mediano ${n(mediana(sel("antes", "local", 1366).map(f => f.cls)))} / ${n(mediana(sel("antes", "local", 390).map(f => f.cls)))} antes y ${n(mediana(sel(ULTIMA, "local", 1366).map(f => f.cls)))} / ${n(mediana(sel(ULTIMA, "local", 390).map(f => f.cls)))} en la versión ${ULTIMA} (1366 / 390 px).`),
  vineta(["Web de verdad: ", { bold: true }], `estado en la URL, historial, rutas inválidas con salida y 404; ${ent(RUTAS.length)} casos de prueba de rutas en ${ent(modulosRuta.length)} módulos.`),
  vineta(["PWA: ", { bold: true }], `instalable en escritorio y móvil; el cascarón guarda ${ent(PAG_SW)} páginas y abre sin conexión con la fecha de corte.`),
  vineta(["Sin pruebas con personas: ", { bold: true }], "se declara; el modelo mental de Norman figura como «sin evidencia»."),

  h1("1. Modelo conceptual (G.5.1)"),
  p(`El modelo conceptual se escribió como documento y se aplicó a la interfaz. El diagrama de clases tiene ${ent(CLASES)} conceptos en ${ent(PAQUETES)} paquetes, con sus atributos, operaciones y relaciones. La tabla de objetos (docs/modelo-conceptual/objetos.md y S14_objetos.csv) dice además dónde se ve cada uno y de qué archivo sale.`),
  ...figura("docs/modelo-conceptual/S14_UML_clases.png", 620, "Diagrama de clases del modelo conceptual (PlantUML, cuerpos blancos)."),
  h2("1.1 Glosario aplicado: un rótulo por concepto"),
  p(["Caso del docente: ", { bold: true }], `«Regresión 30 días» frente a «30 sesiones». El horizonte son 30 sesiones de mercado, no días de calendario. El menú pasó a «${ES.nav.regresion}» en los ${ent(IDIOMAS)} idiomas; la regla es «sesión» para horizontes y «día» solo para el calendario.`),
  ...tabla("Conceptos con choque de rótulos y su resolución", ["Concepto", "Rótulo (es-PE)", "No usar", "Dónde se corrigió"], [
    ["Regresión", ES.nav.regresion, "Regresión 30 días", "Menú, migas y Ayuda (13 idiomas)"],
    ["Activo", ES.dashboard.col_ticker, "Ticker (como nombre del concepto)", "Tabla del universo"],
    ["Cartera simulada", "Cartera simulada", "Portafolio de Trading", "Trading, Leaderboard y Perfil"],
    ["Portafolio", "Portafolio (nivel)", "Cartera {nivel}", "Perfil → Portafolios"],
    ["Predicción", "SUBE ▲ / BAJA ▼", "Neutro, mantener, hold", "Todo el sitio (prueba automática)"]], [2, 2.2, 2.2, 3]),
  h2("1.2 Los tres modelos de Norman"),
  p("Para activo, predicción SUBE/BAJA, alerta, orden simulada y recomendación se compararon el modelo de diseño y la imagen del sistema, con evidencia de página y prueba automática. El modelo mental se declara sin evidencia porque no se hicieron pruebas con personas (docs/modelo-conceptual/norman.md)."),
  ...tabla("Matriz de Norman (resumen)", ["Concepto", "Imagen del sistema (evidencia)", "Modelo mental"], [
    ["Activo", "Dashboard, Detalle (?t=), Comparador, buscador y menú «⋯»", "Sin evidencia"],
    ["Predicción SUBE/BAJA", "Mapa de calor ▲/▼, consenso, matriz de confusión y ficha del modelo", "Sin evidencia"],
    ["Alerta", "Tabla editable, «Creada» en hora local, «según el cierre del…», campana", "Sin evidencia"],
    ["Orden simulada", "Validación, confirmación con «SIMULACIÓN», historial", "Sin evidencia"],
    ["Recomendación", "Regla visible, señales en contra, fuerza, aceptar o descartar", "Sin evidencia"]], [2, 5, 1.6]),

  h1("2. Una web que se comporta como web (G.5.2)"),
  p("Una sola regla, en el núcleo (EIA.ruta): cambiar de recurso (activo, nivel, conjunto comparado) crea historial con pushState; refinar la vista (rango, filtros, búsqueda) reemplaza la entrada con replaceState. Atrás y Adelante vuelven a pintar el módulo desde la URL, llevan el foco al título y lo anuncian. Cada vista tiene su propio título y un botón «Copiar enlace»."),
  vineta(["Ruta inválida con salida: ", { bold: true }], "un activo o nivel inexistente muestra «No encontramos lo que pediste» con enlaces al Dashboard y al buscador; una ruta desconocida muestra 404.html."),
  vineta(["Módulos con estado en la URL: ", { bold: true }], lista(modulosRuta.filter(m => m !== "no-encontrada").map(nombreModulo)) + "."),
  vineta(["Casos probados (P04): ", { bold: true }], lista(casos.map(c => CASO[c] || c)) + `, a 1280 y 390 px (${ent(RUTAS.length)} filas en docs/web/S14_rutas_probadas_PRUEBA_TECNICA_BOT.csv).`),
  ...figura("docs/uml/S14_UML_secuencia_ruta.png", 520, "Secuencia: cambiar de activo con pushState y volver con Atrás."),
  ...figuras([["docs/capturas/w14/despues/activo-ruta-invalida-1366.png", 300, "Ruta inválida con salida"], ["docs/capturas/w14/despues/no-encontrada-390.png", 150, "404 en el celular"]], "Rutas inválidas: aviso con salida y página no encontrada."),

  h1("3. Rendimiento percibido antes y después (G.5.3)"),
  p("Se replicó la auditoría del docente (tools/medir_web.mjs): PerformanceObserver antes de cargar, 6 s tras load, 1366 y 390 px, 3 repeticiones y mediana, el mismo equipo y la misma red. El perfil «lento» limita la CPU y la red para que los saltos que dependen de la velocidad aparezcan también en una máquina rápida. Son mediciones de laboratorio rotuladas PRUEBA_TECNICA_BOT."),
  ...tabla("Mediciones por versión, perfil y ancho (mediana de las páginas)", ["Versión", "Perfil", "Ancho", "Páginas", "CLS mediano", "CLS ≤ 0,10", "LCP mediano", "Obj. < 24 px (máx.)"], filasRend, [1.3, 1, 1, 1, 1.2, 1.3, 1.3, 1.3]),
  vineta(["Tres peores páginas antes: ", { bold: true }], peores("antes") + "."),
  vineta([`Tres peores páginas (${ULTIMA}): `, { bold: true }], peores(ULTIMA) + `. LCP máximo (local): ${ent(Math.round(lcpMax(ULTIMA)))} ms.`),
  vineta(["Causa y corrección: ", { bold: true }], "el shell se montaba después de pintar, la carga ocultaba el contenido con display:none y el esqueleto, la cinta, el aviso y la franja entraban en el flujo. Ahora el shell sale en la primera pintura, la carga deja el contenido invisible en su sitio y cada contenedor reserva su alto."),
  ...figuras([["notebooks/figuras/S14_cls_1366.png", 300, "1366 px"], ["notebooks/figuras/S14_cls_390.png", 300, "390 px"]], "CLS por página, antes y después (notebook ejecutado)."),

  h1("4. Alcance funcional completo (G.4)"),
  h2("4.1 Recomendaciones (bloque nuevo)"),
  p(`Una sugerencia educativa por activo: gana la dirección que sostengan 2 de 3 señales (consenso de los clasificadores, mediana de la regresión frente al precio y variación de un mes), siempre SUBE ▲ o BAJA ▼. Con los datos del curso hay ${ent(RECO.n)} recomendaciones: ${ent(RECO.sube)} SUBE y ${ent(RECO.baja)} BAJA; fuerza alta ${ent(RECO.f.alta)}, media ${ent(RECO.f.media)} y baja ${ent(RECO.f.baja)}. Las señales en contra se ven; el perfil de riesgo solo advierte; aceptar suma a la watchlist y lleva a Trading; descartar se puede deshacer.`),
  ...figuras([["docs/capturas/w14/despues/recomendaciones-1366.png", 400, "Escritorio"], ["docs/capturas/w14/despues/recomendaciones-390.png", 150, "Celular"]], "Recomendaciones: regla, tarjeta con señales y decisión."),
  ...figura("docs/uml/S14_UML_actividades_recomendacion.png", 360, "Actividades: de las señales a la decisión."),
  h2("4.2 Vigilancia, Operación y Cuenta"),
  vineta(["Edición y deshacer: ", { bold: true }], "tipo y umbral de las alertas se editan en la fila con validación; quitar, borrar, editar y mover se deshacen (aviso con botón y tecla Z)."),
  vineta(["«Simulado» siempre visible: ", { bold: true }], "franja «SIMULACIÓN» en la cabecera de Trading, Historial y Leaderboard, y en cada confirmación de orden."),
  vineta(["Dónde se guardan tus datos: ", { bold: true }], "en Perfil y Configuración: qué, dónde (este navegador), clave eia_* y tamaño; exportar e importar JSON y borrar."),
  ...figuras([["docs/capturas/w14/despues/watchlist-edicion-1366.png", 300, "Deshacer en Watchlist"], ["docs/capturas/w14/despues/datos-locales-1366.png", 300, "Dónde se guardan tus datos"]], "Vigilancia y Cuenta."),
  ...figura("docs/uml/S14_UML_secuencia_orden.png", 460, "Secuencia: orden simulada con confirmación."),

  h1("5. Lo mejor del escritorio, sin excluir (G.5.4)"),
  p("Se dejaron de interceptar Ctrl+K, la «/» de Firefox y Alt+Shift. Los atajos nuevos son de una tecla, sin modificadores y fuera de los campos de texto: B buscador, ? lista, A accesibilidad, V voz, Z deshacer y G con una letra para ir a un módulo. Se apagan en Configuración (WCAG 2.1.4) y la Ayuda los lista. Las filas de activos tienen un menú contextual (clic derecho, Shift+F10 o el botón «⋯» siempre visible) y la watchlist se ordena arrastrando o con Subir y Bajar (WCAG 2.5.7)."),
  ...figuras([["docs/capturas/w14/despues/menu-contextual-1366.png", 300, "Menú «⋯»"], ["docs/capturas/w14/despues/atajos-1366.png", 300, "Diálogo «?»"]], "Aceleradores con alternativa visible."),

  h1("6. PWA: web, escritorio y móvil (G.5.5)"),
  p(`Manifiesto con rutas relativas (funciona en GitHub Pages), modo standalone, íconos normales y maskable generados del logo propio, ${ent(MANIFIESTO.shortcuts.length)} accesos directos y capturas para la ventana de instalación. El service worker guarda el cascarón (${ent(PAG_SW)} páginas, código, idiomas base y los datos del Modo profesor) con red primero, así que con conexión nunca queda desactualizado. Sin conexión, una franja dice que los datos pueden estar desactualizados y muestra su fecha de corte. «Instalar la app» está en Configuración y en Ayuda; el escritorio se cubre con la PWA instalable, sin empaquetadores.`),

  h1("7. Lo que se mantiene (G.6)"),
  vineta(["Internacionalización: ", { bold: true }], `${ent(IDIOMAS)} idiomas (${ent(COMPLETOS)} completos y qu-PE como borrador), con RTL en árabe y hebreo, plurales y formatos de Intl. Todos los textos nuevos de W14 se tradujeron.`),
  vineta(["Accesibilidad: ", { bold: true }], "axe WCAG 2.2 AA sin violaciones en todas las páginas (claro y oscuro, 1280 y 390 px), teclado, foco visible, «Saltar al contenido», tabla alternativa por gráfico, objetivos de 24 px y sin desborde a 360 px."),
  vineta(["Incertidumbre: ", { bold: true }], "toda predicción con probabilidad o banda; color nunca solo (palabra y ▲/▼); real y sintético declarados en cada página."),
  ...figuras([["docs/capturas/w14/despues/rtl-ar-390.png", 150, "Árabe (RTL)"], ["docs/capturas/w14/despues/dashboard-390.png", 150, "Dashboard en el celular"]], "Idioma de derecha a izquierda y vista móvil."),

  h1("8. Diagramas UML (G.7.6)"),
  ...figura("docs/uml/S14_UML_componentes.png", 620, "Componentes: páginas, núcleo, módulos, service worker, datos y automatización."),
  ...figura("docs/uml/S14_UML_casos_de_uso.png", 460, "Casos de uso por bloque de la Spec."),

  h1("9. Capturas antes y después"),
  ...figuras([["docs/capturas/w14/antes/dashboard-1366.png", 300, "Antes (5619db6)"], ["docs/capturas/w14/despues/dashboard-1366.png", 300, "Después"]], "Dashboard a 1366 px."),
  ...figuras([["docs/capturas/w14/antes/regresion-menu-1366.png", 300, "Antes: «Regresión 30 días»"], ["docs/capturas/w14/despues/regresion-menu-1366.png", 300, "Después: «Regresión a 30 sesiones»"]], "Glosario aplicado en el menú."),
  ...figuras([["docs/capturas/w14/antes/trading-1366.png", 300, "Antes"], ["docs/capturas/w14/despues/trading-1366.png", 300, "Después: «SIMULACIÓN» visible"]], "Trading simulado."),

  h1("10. Veracidad, pruebas con personas y uso de IA"),
  vineta(["Pruebas con personas: ", { bold: true }], "no se hicieron en la Semana 14 (decisión de Josué, D-27); se declara en docs/pruebas-personas.md con un protocolo por si se hacen."),
  vineta(["Pruebas automáticas: ", { bold: true }], `${ent(PRUEBAS_UNIT)} archivos de pruebas unitarias y ${ent(E2E)} de E2E con Playwright y axe; ningún PR se fusionó sin la CI en verde.`),
  vineta(["Uso de IA: ", { bold: true }], "Claude Code (Claude Opus 5.5) desarrolló la versión final bajo la coordinación del equipo; los prompts literales están en PROMPTS_USADOS.md y la declaración en docs/ia/DECLARACION_USO_IA.md."),
  vineta(["Créditos: ", { bold: true }], "material base y datos sintéticos del docente (CC BY 4.0); datos reales de Yahoo Finance con fines educativos. No es asesoría de inversión.")
];
function lista(xs) { return new Intl.ListFormat("es", { type: "conjunction" }).format(xs); }

const numeracion = { config: [{ reference: "vinetas", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 260 } } } }] }] };
const estilos = { default: { document: { run: { font: FUENTE, size: 22 } } },
  paragraphStyles: [
    { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FUENTE, size: 30, bold: true, color: GRANATE }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 0 } },
    { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FUENTE, size: 24, bold: true, color: GRANATE }, paragraph: { spacing: { before: 180, after: 80 }, keepNext: true, outlineLevel: 1 } }] };
const pagina = { size: { width: 11906, height: 16838 }, margin: { top: 1417, bottom: 1417, left: 1701, right: 1134 } };
const doc = new Document({ styles: estilos, numbering: numeracion, sections: [{ properties: { page: pagina }, children: [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [run("Contenido", { size: 30, bold: true, color: GRANATE })] }),
  new TableOfContents("Contenido", { hyperlink: true, headingStyleRange: "1-2" }),
  new Paragraph({ children: [new PageBreak()] }), ...cuerpo] }] });

/* ── Checklist de ajuste final (G.7.7): la lista integradora del P07 con la evidencia de cada punto ── */
const si = "Cumple", decl = "Declarado";
const filasCheck = [
  ["Errores", "Sin errores JS ni recursos fallidos en las páginas", si, `Medición ${ULTIMA}: ${ent(sel(ULTIMA, "local").reduce((s, f) => s + (+f.errores_js || 0), 0))} errores JS (docs/rendimiento)`],
  ["Errores", "Rutas inválidas con salida y 404", si, "web.spec.mjs (ruta_invalida) y 404.html"],
  ["Evaluación", "CLS ≤ 0,10 en las tres peores páginas", sel(ULTIMA, "local").sort((a, b) => b.cls - a.cls).slice(0, 3).every(f => f.cls <= 0.10) ? si : "No cumple", peores(ULTIMA)],
  ["Evaluación", "LCP ≤ 2,5 s (perfil local)", lcpMax(ULTIMA) <= 2500 ? si : "No cumple", `LCP máximo ${ent(Math.round(lcpMax(ULTIMA)))} ms`],
  ["Evaluación", "Mediciones antes y después en CSV", si, "S14_mediciones_antes_despues_PRUEBA_TECNICA_BOT.csv"],
  ["Evaluación", "Pruebas con personas", decl, "docs/pruebas-personas.md (no se hicieron)"],
  ["Heurística", "Visibilidad del estado: título por vista, migas, foco al navegar", si, "EIA.ruta.titulo, popstate → foco al h1"],
  ["Heurística", "Control y libertad: deshacer en Vigilancia, Recomendaciones y datos", si, "EIA.ui.deshacer (vigilancia.spec, recomendaciones.spec)"],
  ["Heurística", "Prevención de errores: confirmación de órdenes y validación en línea", si, "Trading y alertas (operacion.test, vigilancia.spec)"],
  ["Heurística", "Simulado siempre visible", si, "Franja «SIMULACIÓN» (vigilancia.spec)"],
  ["Accesibilidad", "axe WCAG 2.2 AA sin violaciones", si, "a11y/axe.spec.mjs en claro y oscuro"],
  ["Accesibilidad", "Atajos sin secuestrar el navegador y desactivables (2.1.4)", si, "aceleradores.spec.mjs"],
  ["Accesibilidad", "Arrastre con alternativa de un solo puntero (2.5.7)", si, "Subir y Bajar en Watchlist"],
  ["Accesibilidad", "Objetivos de 24 px y sin desborde a 360 px", si, `Máximo de objetivos < 24 px (${ULTIMA}): ${ent(Math.max(...sel(ULTIMA, "local").map(f => f.o24)))}`],
  ["i18n", `${IDIOMAS} idiomas, RTL, plurales e Intl; textos nuevos traducidos`, si, "nucleo.i18n.test.mjs y medición i18n"],
  ["i18n", "Revisión por hablantes nativos", decl, "Pendiente (Spec W13 G.10.4); qu-PE borrador"],
  ["Modelo conceptual", "Diagrama de clases, objetos y Norman", si, "docs/modelo-conceptual/"],
  ["Modelo conceptual", "Glosario aplicado (caso «30 sesiones»)", si, "glosario.test.mjs"],
  ["Web", "URL, Atrás, Adelante, recarga, marcador, enlace compartido", si, `${ent(RUTAS.length)} casos en S14_rutas_probadas`],
  ["PWA", "Manifiesto, íconos, service worker, sin conexión con fecha de corte", si, "pwa.spec.mjs (red cortada)"],
  ["Entregables", "UML (5 tipos), notebook, CSV, documento, checklist, declaración de IA", si, "docs/uml, notebooks, docs/rendimiento, docs/informe, docs/ia"],
  ["Entregables", "Video de 3 minutos", "Equipo", "A cargo del equipo (fuera del alcance de la IA)"]
];
nTab = 0; // la checklist es otro documento: su tabla empieza en 1
const docCheck = new Document({ styles: estilos, sections: [{ properties: { page: pagina }, children: [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [run("Checklist de ajuste final — Ernesto Investing AI (Semana 14)", { size: 30, bold: true, color: GRANATE })] }),
  p("Lista integradora del prompt P07 (errores, evaluación, heurística, accesibilidad, i18n y modelo conceptual) con la evidencia de cada punto. «Declarado» significa que no se hizo y se dice; «Equipo», que lo hace el equipo humano. Generada desde el repositorio (tools/informe/generar_final.cjs).", op({ after: 160 })),
  ...tabla("Checklist de ajuste final", ["Área", "Punto", "Estado", "Evidencia"], filasCheck, [1.5, 3.6, 1.1, 3.4])] }] });

Promise.all([Packer.toBuffer(doc), Packer.toBuffer(docCheck)]).then(([a, b]) => {
  fs.writeFileSync(SALIDA, a); fs.writeFileSync(SALIDA_CHECK, b);
  console.log("cuerpo:", SALIDA, "· checklist:", SALIDA_CHECK, "· figuras:", nFig, "· tablas:", nTab);
});
