// Vigilancia y Operación (Spec W14 G.4, T-123): edición y deshacer, «simulado» siempre visible.
import test from "node:test";
import assert from "node:assert/strict";
import { leer } from "./_util.mjs";

const comun = leer("js", "common.js"), watch = leer("js", "watchlist.js");

test("Núcleo: aviso con «Deshacer» que no se va mientras tiene foco o puntero, y deshacer el último", () => {
  assert.match(comun, /EIA\.ui\.deshacer = function \(texto, alDeshacer\)/);
  assert.match(comun, /addEventListener\("focusin", \(\) => clearTimeout\(reloj\)\)/);
  assert.match(comun, /addEventListener\("mouseenter", \(\) => clearTimeout\(reloj\)\)/);
  assert.match(comun, /EIA\.deshacerUltimo = /);
  assert.match(comun, /if \(hecho\) return false;/, "deshacer dos veces no hace nada");
});

test("Watchlist: quitar un activo y borrar una alerta ofrecen «Deshacer» y devuelven a la misma posición", () => {
  assert.match(watch, /EIA\.ui\.deshacer\(t\("watchlist\.quitado"/);
  assert.match(watch, /EIA\.watch\.guardar\(antes\)/);
  assert.match(watch, /EIA\.ui\.deshacer\(t\("watchlist\.alerta_borrada"/);
  assert.match(watch, /guardarAlertas\(antes\)/);
});

test("Watchlist: tipo y umbral se editan en la fila, con validación y «Deshacer»; creación con hora local", () => {
  assert.match(watch, /<select class="tipo-alerta" id="tipo-\$\{esc\(a\.id\)\}" data-tipo=/);
  assert.match(watch, /aria-describedby="umbral-\$\{esc\(a\.id\)\}-error"/);
  assert.match(watch, /EIA\.ui\.deshacer\(t\("watchlist\.alerta_editada"/);
  assert.match(watch, /creada: new Date\(\)\.toISOString\(\)/);
  assert.match(watch, /EIA\.fmt\.fechaHora\(a\.creada\)/);
});

test("Notificaciones: cada una se puede borrar, con «Deshacer» y nombre accesible que dice cuál", () => {
  assert.match(comun, /data-borrar-notif=/);
  assert.match(comun, /t\("shell\.notif_borrar", \{ texto \}\)/);
  assert.match(comun, /EIA\.notificaciones\.restaurar\(n, i\)/);
});

test("Operación: la franja «SIMULACIÓN» está en la cabecera de Trading, Historial y Leaderboard, y en las confirmaciones", () => {
  assert.match(comun, /const PAGINAS_SIMULACION = \["trading", "ordenes", "leaderboard"\];/);
  assert.match(comun, /\$\{franjaSimulacion\(\)\}\$\{franjaIdioma\(\)\}/);
  assert.match(leer("js", "trading.js"), /EIA\.ui\.insigniaSimulacion\("en-dialogo"\)/);
  assert.match(comun, /caja\.innerHTML = `\$\{EIA\.ui\.insigniaSimulacion\("en-dialogo"\)\}/, "también en «Llevar a Trading»");
  // Palabra + símbolo, nunca solo color
  assert.match(comun, /<span class="insignia-sim-ico" aria-hidden="true">◆<\/span> <strong>\$\{esc\(EIA\.t\("sim\.insignia"\)\)\}<\/strong>/);
});
