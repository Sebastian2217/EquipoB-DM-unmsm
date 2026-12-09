// Aceleradores de escritorio sin excluir (Spec W14 G.5.4, T-125): atajos de una tecla que no secuestran los del
// navegador, se pueden apagar (WCAG 2.1.4), menú contextual con alternativa visible y ordenar con un solo puntero.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { leer } from "./_util.mjs";

const require = createRequire(import.meta.url);
const comun = leer("js", "common.js");
const cuerpo = (desde, largo) => comun.slice(comun.indexOf(desde), comun.indexOf(desde) + largo);

test("Ningún atajo usa Ctrl, Alt o ⌘ ni la «/» de Firefox: Ctrl+K y Alt+Shift+A/V ya no se interceptan", () => {
  assert.doesNotMatch(comun, /e\.code === "KeyK"/);
  assert.doesNotMatch(comun, /e\.altKey && e\.shiftKey/);
  assert.doesNotMatch(comun, /e\.key === "\/"/);
  const f = cuerpo("function atajoDeUnaTecla(e)", 1500);
  assert.match(f, /e\.ctrlKey \|\| e\.metaKey \|\| e\.altKey \|\| e\.repeat/, "con un modificador no hace nada");
  assert.match(f, /escribiendo \|\| document\.querySelector\("dialog\[open\]"\)/, "ni escribiendo ni con un diálogo abierto");
  assert.match(f, /\[data-teclas-propias\]/, "ni en el gráfico explorable, que usa sus propias teclas");
  assert.match(f, /e\.code\.slice\(3\)/, "teclados de otras escrituras: tecla física");
});

test("Atajos: B buscador, ? lista, A accesibilidad, V voz, Z deshacer y G + letra; se apagan con eia_atajos", () => {
  const { EIA } = require("../../js/common.js");
  assert.deepEqual(EIA.ATAJOS.slice(0, 6).map(a => a[0]), ["B", "?", "A", "V", "Z", "G → …"]);
  assert.equal(EIA.IR_A.d, "index.html");
  assert.equal(EIA.IR_A.e, "recomendaciones.html");
  const destinos = Object.values(EIA.IR_A);
  assert.equal(new Set(destinos).size, destinos.length, "una letra por página");
  for (const a of destinos) assert.ok(require("node:fs").existsSync(new URL("../../" + a, import.meta.url)), a);
  assert.match(comun, /EIA\.atajosActivos = \(\) => EIA\.estado\.get\("eia_atajos"\) !== "off"/);
  assert.match(leer("js", "configuracion.js"), /EIA\.estado\.set\("eia_atajos", el\.checked \? null : "off"\)/);
  assert.match(leer("configuracion.html"), /id="h-teclado"/);
  assert.match(leer("js", "ayuda.js"), /const ATAJOS = EIA\.ATAJOS;/, "Ayuda y el diálogo «?» muestran la misma lista");
  // La pista del buscador ya no promete Ctrl K
  assert.match(comun, /EIA\.atajosActivos\(\) \? '<kbd aria-hidden="true">B<\/kbd>'/);
});

test("Menú contextual: patrón menu de WAI-ARIA, clic derecho, Shift+F10 o tecla Menú y botón «⋯» siempre visible", () => {
  const m = cuerpo("EIA.ui.menuActivo = function", 2600);
  assert.match(m, /setAttribute\("role", "menu"\)/);
  assert.match(m, /role="menuitem" tabindex="-1"/);
  for (const k of ["ArrowDown", "ArrowUp", "Home", "End", "Escape"]) assert.ok(m.includes('"' + k + '"'), k);
  assert.match(comun, /e\.key === "ContextMenu" \|\| \(e\.shiftKey && e\.key === "F10"\)/);
  assert.match(comun, /const f = !e\.shiftKey && e\.target\.closest/, "Shift + clic derecho deja el menú del navegador");
  assert.match(comun, /class="ctl-ico menu-mas" data-menu-activo=.*aria-haspopup="menu" aria-label=/);
  for (const p of ["dashboard", "watchlist"]) assert.match(leer("js", p + ".js"), /menuActivo: \w+ => \w+\.ticker/, p);
});

test("Watchlist: ordenar arrastrando el asa o con Subir y Bajar (un solo puntero, WCAG 2.5.7), con «Deshacer»", () => {
  const w = leer("js", "watchlist.js");
  assert.match(w, /class="asa" draggable="true" data-arrastrar=.* aria-hidden="true"/, "el asa es solo para el puntero");
  assert.match(w, /data-mover="\$\{dir\}".*aria-label="\$\{esc\(t\("watchlist\." \+ dir \+ "_aria"/);
  assert.match(w, /b\("subir", "↑", f\.puesto === 1\)/, "Subir deshabilitado en el primero");
  assert.match(w, /b\("bajar", "↓", f\.puesto === total\)/, "Bajar deshabilitado en el último");
  assert.match(w, /EIA\.ui\.deshacer\(texto, \(\) => \{ EIA\.watch\.guardar\(antes\); pintarLista\(\); \}\)/);
  for (const ev of ["dragstart", "dragover", "drop", "dragend"]) assert.ok(w.includes('"' + ev + '"'), ev);
});
