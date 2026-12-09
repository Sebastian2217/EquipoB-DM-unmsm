// Glosario de un rótulo por concepto (Spec W14 G.5.1, T-126): falla si reaparece un rótulo prohibido en es-PE, en-US o
// en el HTML. Caso del docente: «Regresión 30 días» frente a «30 sesiones».
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { leer, leerJSON, manifiesto, PAGINAS_SITIO } from "./_util.mjs";

/** Todos los textos de un diccionario (hojas y formas de plural). */
function textos(d, p = "", out = []) {
  for (const [k, v] of Object.entries(d)) {
    if (typeof v === "string") out.push([p + k, v]);
    else if (v && typeof v === "object") textos(v, p + k + ".", out);
  }
  return out;
}
const es = leerJSON("locales", "es-PE.json"), en = leerJSON("locales", "en-US.json");
/** Rótulos prohibidos por idioma (el concepto ya tiene su rótulo en el glosario). datos.* son textos de los JSON. */
const PROHIBIDOS = {
  "es-PE": [/Regresión 30 días/i, /portafolio de Trading/i, /tu portafolio\b/i, /cartera \{nivel\} en Portafolios/i, /\bNEUTRO\b|\bMANTENER\b|\bHOLD\b/],
  "en-US": [/30-day regression/i, /trading portfolio/i, /your portfolio is empty/i, /\bNEUTRAL\b|\bHOLD\b/]
};

for (const [tag, d] of [["es-PE", es], ["en-US", en]]) {
  test(`${tag}: ningún texto usa un rótulo prohibido por el glosario`, () => {
    const malos = textos(d).filter(([k]) => !k.startsWith("datos.") && !k.startsWith("voz.")).filter(([, v]) => PROHIBIDOS[tag].some(r => r.test(v)));
    assert.deepEqual(malos, []);
  });
}

test("El caso del docente: la regresión es «a 30 sesiones» en el menú de los 13 idiomas", () => {
  assert.equal(es.nav.regresion, "Regresión a 30 sesiones");
  assert.equal(en.nav.regresion, "30-session regression");
  const dias = /\bd[ií]as\b|\bdays?\b|\bdias\b|jours|\b30 Tage\b|30 日|p'unchaw/i;
  for (const { tag } of manifiesto().idiomas) assert.doesNotMatch(leerJSON("locales", tag + ".json").nav.regresion, dias, tag);
});

test("El HTML no trae rótulos viejos (las páginas y el texto de respaldo antes de traducir)", () => {
  for (const p of [...PAGINAS_SITIO, "404.html"]) assert.doesNotMatch(leer(p), /Regresión 30 días|30-day regression/, p);
});

test("Activo y cartera simulada: la tabla del universo dice «Activo» y Trading/Leaderboard hablan de la cartera simulada", () => {
  assert.equal(es.dashboard.col_ticker, "Activo");
  assert.equal(en.dashboard.col_ticker, "Asset");
  assert.match(es.trading.valor, /cartera simulada/);
  assert.match(es.leaderboard.usted, /cartera simulada/);
  assert.match(en.trading.valor, /Simulated portfolio/);
});

test("Modelo conceptual: diagrama de clases con cuerpos blancos, tabla de objetos, Norman sin evidencia y glosario", () => {
  const dir = "docs/modelo-conceptual/";
  for (const f of ["S14_UML_clases.puml", "objetos.md", "S14_objetos.csv", "norman.md", "glosario.md"]) assert.ok(existsSync(new URL("../../" + dir + f, import.meta.url)), f);
  const puml = leer("docs", "modelo-conceptual", "S14_UML_clases.puml");
  assert.match(puml, /skinparam classBackgroundColor white/);
  for (const c of ["Activo", "PrediccionSubeBaja", "Recomendacion", "Alerta", "OrdenSimulada", "CarteraSimulada", "Portafolio"]) assert.match(puml, new RegExp("class " + c + " "), c);
  const norman = leer("docs", "modelo-conceptual", "norman.md");
  assert.equal((norman.match(/\*\*Sin evidencia\*\*/g) || []).length, 5, "los cinco conceptos declaran el modelo mental sin evidencia");
  const csv = leer("docs", "modelo-conceptual", "S14_objetos.csv").trim().split("\n");
  assert.equal(csv[0], "concepto,atributos,operaciones,relaciones,donde_se_ve,fuente_de_datos");
  assert.ok(csv.length > 20);
  // El glosario nombra los rótulos que usa el menú
  const glosario = leer("docs", "modelo-conceptual", "glosario.md");
  for (const r of [es.nav.regresion, es.nav.recomendaciones, "Cartera simulada", "Watchlist", "SIMULACIÓN"]) assert.ok(glosario.includes(r), r);
  assert.match(leer("docs", "pruebas-personas.md"), /no hizo pruebas con personas/);
});
