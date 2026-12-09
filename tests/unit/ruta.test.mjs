// Una web que se comporta como web (Spec W14 G.5.2, prompt P04, T-122). El comportamiento (Atrás, Adelante, recarga,
// marcador, enlace compartido, ruta inválida, filtro e idioma) se prueba en tests/e2e/web.spec.mjs; estas pruebas
// protegen la regla en el código: un solo núcleo de rutas, pushState para el recurso y replaceState para refinar.
import test from "node:test";
import assert from "node:assert/strict";
import { leer, diccionario, manifiesto } from "./_util.mjs";

const comun = leer("js", "common.js");
/** Módulos con estado en la URL y lo que debe leer cada uno. */
const MODULOS = {
  dashboard: ["EIA.ruta.vista(\"dashboard\"", "EIA.ruta.activo("],
  activo: ["EIA.ruta.vista(\"activo\"", "EIA.ruta.activo("],
  comparador: ["EIA.ruta.get(\"activos\")", "EIA.ruta.escribir({ activos:"],
  clasificacion: ["EIA.ruta.vista(\"clasificacion\"", "EIA.ruta.activo("],
  regresion: ["EIA.ruta.vista(\"regresion\"", "EIA.ruta.activo("],
  ordenes: ["EIA.ruta.vista(\"ordenes\""],
  portafolios: ["EIA.ruta.recurso(\"nivel\""],
  backtesting: ["EIA.ruta.recurso(\"nivel\""],
  ayuda: ["EIA.ruta.get(\"q\")", "EIA.ruta.escribir({ q:"],
  trading: ["EIA.ruta.activo("]
};

test("Núcleo: EIA.ruta usa pushState solo para un recurso nuevo y replaceState para refinar", () => {
  assert.match(comun, /EIA\.ruta = \{/);
  assert.match(comun, /if \(opciones && opciones\.nuevo\) global\.history\.pushState\(/);
  assert.match(comun, /else global\.history\.replaceState\(/);
  // Fuera de EIA.ruta no se toca el historial
  const fuera = comun.slice(0, comun.indexOf("EIA.ruta = {")) + comun.slice(comun.indexOf("const quitarParametro"));
  assert.doesNotMatch(fuera, /history\.(push|replace)State/);
});

test("Núcleo: cambiar de activo crea historial por defecto; el formulario de Trading y la voz no", () => {
  assert.match(comun, /EIA\.setActivo = function \(t, opciones\)/);
  assert.match(comun, /EIA\.ruta\.escribir\(\{ t \}, \{ nuevo: o\.nuevo !== false \}\)/);
  assert.match(leer("js", "trading.js"), /EIA\.setActivo\(e\.target\.value, \{ nuevo: false \}\)/);
  assert.match(leer("js", "a11y", "voz.js"), /EIA\.setActivo\(a\.valor, \{ url: false \}\)/);
});

test("Núcleo: Atrás/Adelante vuelve a pintar desde la URL, lleva el foco al h1 y anuncia el título", () => {
  const i = comun.indexOf('addEventListener("popstate"');
  assert.ok(i > 0, "hay oyente de popstate");
  const cuerpo = comun.slice(i, i + 400);
  // Un enlace a #contenido («Saltar al contenido») también dispara popstate: solo se repinta si cambió la consulta
  assert.match(cuerpo, /busqueda === _busquedaVista\) return;/);
  assert.match(cuerpo, /await correr\(false\)/);
  assert.match(cuerpo, /EIA\.ruta\.enfocar\(\)/);
  assert.match(cuerpo, /EIA\.ui\.anunciar\(document\.title\)/);
});

test("Núcleo: ruta inválida con salida y título único por vista", () => {
  assert.match(comun, /EIA\.ui\.rutaInvalida = function/);
  assert.match(comun, /href="index\.html"/);
  assert.match(comun, /data-abrir-buscador/);
  // El aviso se quita antes de cada pintado (no queda colgado al volver a una ruta válida)
  assert.match(comun, /\$\$\("\.estado-error, \.ruta-invalida", main\)/);
  // Lo pedido se muestra recortado y como texto
  assert.match(comun, /String\(pedido\)\.slice\(0, 40\)/);
  assert.match(comun, /EIA\.t\("ruta\.titulo_vista", \{ recurso, pagina \}\)/);
});

for (const [modulo, usos] of Object.entries(MODULOS)) {
  test(`${modulo}: el estado de la vista sale de la URL con EIA.ruta, sin historial ni URLSearchParams propios`, () => {
    const js = leer("js", modulo + ".js");
    for (const u of usos) assert.ok(js.includes(u), `${modulo} usa ${u}`);
    assert.doesNotMatch(js, /history\.(push|replace)State/, "solo el núcleo toca el historial");
    assert.doesNotMatch(js, /new URLSearchParams\(global\.location\.search\)/, "se lee con EIA.ruta");
  });
}

test("Copiar enlace: botón en el HTML de las ocho páginas con estado, traducido y atendido por el núcleo", () => {
  for (const p of ["index", "activo", "comparador", "clasificacion", "regresion", "portafolios", "backtesting", "ordenes"]) {
    const h = leer(p + ".html");
    assert.match(h, /<button type="button" class="btn-enlace" data-copiar-enlace data-i18n-attr="title=shell\.copiar_enlace_titulo"/, p);
    assert.match(h, /data-i18n="shell\.copiar_enlace"/, p);
  }
  assert.match(comun, /closest\("\[data-copiar-enlace\]"\)\) EIA\.copiarEnlace\(\)/);
  // El idioma es de cada persona: no viaja en el enlace
  assert.match(comun, /u\.searchParams\.delete\("lang"\)/);
});

test("404.html: base dinámica para GitHub Pages, salidas, núcleo antes de <main> y sin indexar", () => {
  const h = leer("404.html");
  assert.match(h, /\.github\\\.io\$/, "detecta github.io para fijar la base del repositorio");
  assert.match(h, /<meta name="robots" content="noindex">/);
  assert.match(h, /href="index\.html"/);
  assert.match(h, /data-abrir-buscador/);
  assert.match(h, /<p class="aviso" role="note"><\/p>/);
  const body = h.indexOf("<body"), nucleo = h.indexOf('src="js/common.js"'), main = h.indexOf("<main");
  assert.ok(body < nucleo && nucleo < main);
  assert.doesNotMatch(leer("js", "no-encontrada.js"), /innerHTML/, "la dirección pedida se pinta como texto");
});

test("Idiomas: las claves de rutas, Copiar enlace y 404 existen en los idiomas completos", () => {
  const usadas = new Set();
  for (const f of ["404.html", "js/common.js", "js/no-encontrada.js", "js/comparador.js", "js/portafolios.js", "js/backtesting.js"]) {
    for (const m of leer(...f.split("/")).matchAll(/["'=]((?:ruta|pagina404)\.[a-z_]+|shell\.(?:copiar_enlace\w*|enlace_\w+))["']/g)) usadas.add(m[1]);
  }
  assert.ok(usadas.size >= 18, "se encontraron las claves usadas: " + usadas.size);
  const completos = manifiesto().idiomas.filter(i => i.estado !== "borrador").map(i => i.tag);
  for (const tag of completos) {
    const d = diccionario(tag);
    for (const k of usadas) {
      const v = k.split(".").reduce((o, p) => (o ? o[p] : undefined), d);
      assert.equal(typeof v, "string", `${tag}: ${k}`);
      assert.doesNotMatch(v, /\d/, `${tag}: ${k} sin cifras sueltas`);
    }
  }
});
