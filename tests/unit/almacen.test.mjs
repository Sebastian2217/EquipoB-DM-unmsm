// «Dónde se guardan tus datos» (Spec W14 G.4, Cuenta; T-123): agrupar las claves eia_, medir, exportar y validar.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { leer } from "./_util.mjs";

const require = createRequire(import.meta.url);
const A = require("../../js/lib/almacen.js");

const entradas = [
  ["eia_watch", '["NVDA","SPY"]'], ["eia_alertas", "[]"], ["eia_theme", '"dark"'], ["eia_filtros", "{}"],
  ["eia_experimento", "1"], ["otra_app", '"no es del sitio"']
];

test("resumen: agrupa por concepto, ignora lo que no empieza por eia_ y deja lo desconocido en «otros»", () => {
  const r = A.resumen(entradas);
  assert.deepEqual(r.map(f => f.id), [...A.GRUPOS.map(g => g[0]), "otros"]);
  assert.deepEqual(r.find(f => f.id === "watchlist").claves, ["eia_watch"]);
  assert.deepEqual(r.find(f => f.id === "preferencias").claves, ["eia_theme"]);
  assert.deepEqual(r.find(f => f.id === "otros").claves, ["eia_experimento"]);
  assert.ok(!r.some(f => f.claves.includes("otra_app")));
  // Tamaño en UTF-16: 2 bytes por unidad de la clave y del valor
  assert.equal(r.find(f => f.id === "watchlist").bytes, 2 * ("eia_watch".length + '["NVDA","SPY"]'.length));
});

test("resumen sin claves eia_: todos los conceptos en cero y sin «otros»", () => {
  const r = A.resumen([["otra_app", "1"]]);
  assert.equal(r.length, A.GRUPOS.length);
  assert.ok(r.every(f => f.bytes === 0 && f.claves.length === 0));
});

test("clavesDe: las del concepto, o las desconocidas para «otros»", () => {
  assert.deepEqual(A.clavesDe("alertas", entradas), ["eia_alertas", "eia_alertas_real"]);
  assert.deepEqual(A.clavesDe("otros", entradas), ["eia_experimento"]);
});

test("exportar: formato y versión declarados, solo claves eia_, valores como JSON", () => {
  const x = A.exportar(entradas, "2026-11-30T05:00:00.000Z");
  assert.equal(x.formato, A.FORMATO);
  assert.equal(x.version, A.VERSION);
  assert.equal(x.exportado, "2026-11-30T05:00:00.000Z");
  assert.deepEqual(x.datos.eia_watch, ["NVDA", "SPY"]);
  assert.equal(x.datos.eia_theme, "dark");
  assert.ok(!("otra_app" in x.datos));
});

test("validar: acepta una exportación y rechaza con el motivo exacto", () => {
  const bueno = JSON.stringify(A.exportar(entradas, "2026-11-30T05:00:00.000Z"));
  const r = A.validar(bueno);
  assert.equal(r.ok, true);
  assert.ok(r.claves.includes("eia_watch"));
  assert.equal(A.validar("{no es json").error, "json");
  assert.equal(A.validar(JSON.stringify({ formato: "otro", version: 1, datos: {} })).error, "formato");
  assert.equal(A.validar(JSON.stringify({ formato: A.FORMATO, version: 1, datos: [] })).error, "formato");
  assert.equal(A.validar(JSON.stringify({ formato: A.FORMATO, version: 99, datos: { eia_watch: [] } })).error, "version");
  assert.equal(A.validar(JSON.stringify({ formato: A.FORMATO, version: 1, datos: {} })).error, "vacio");
  const mala = A.validar(JSON.stringify({ formato: A.FORMATO, version: 1, datos: { "__proto__x": 1 } }));
  assert.equal(mala.error, "clave");
  assert.equal(A.validar("x".repeat(A.MAX_BYTES)).error, "tamano");
});

test("núcleo y páginas: Perfil y Configuración muestran la sección y cargan la biblioteca antes del núcleo", () => {
  for (const p of ["perfil.html", "configuracion.html"]) {
    const h = leer(p);
    assert.match(h, /id="datos-locales"/, p);
    assert.match(h, /data-i18n="datos\.titulo"/, p);
    assert.ok(h.indexOf('src="js/lib/almacen.js"') < h.indexOf('src="js/common.js"'), p + ": almacen.js antes de common.js");
  }
  assert.match(leer("js", "perfil.js"), /EIA\.ui\.datosLocales\(\$\("#datos-locales"\)\)/);
  assert.match(leer("js", "configuracion.js"), /EIA\.ui\.datosLocales\(\$\("#datos-locales"\)\)/);
  const comun = leer("js", "common.js");
  assert.match(comun, /EIA\.ui\.datosLocales = function/);
  // Borrar todo pide confirmación; borrar un concepto tiene «Deshacer»
  assert.match(comun, /datos\.borrar_todo_titulo/);
  assert.match(comun, /EIA\.ui\.deshacer\(t\("datos\.borrado"/);
});
