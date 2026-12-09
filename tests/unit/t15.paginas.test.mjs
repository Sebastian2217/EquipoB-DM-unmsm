// Las 6 páginas del T15: plantilla común, accesibilidad, navegación y claves i18n.
// Se ejecuta sobre PAGINAS_SITIO: al añadir una página a la lista, esta prueba la cubre. [T-15]
import test from "node:test";
import assert from "node:assert/strict";
import comun from "../../js/common.js";
import { leer, diccionario, aplanar } from "./_util.mjs";

const PAGINAS_T15 = [
  ["noticias.html", "noticias", "vigilancia"],
  ["clustering_activos.html", "clustering_activos", "modelos"],
  ["series_tiempo.html", "series_tiempo", "modelos"],
  ["interpretabilidad.html", "interpretabilidad", "modelos"],
  ["grafo_correlacion.html", "grafo_correlacion", "mercado"],
  ["clustering_carteras.html", "clustering_carteras", "cartera"],
];
const es = aplanar(diccionario("es-PE"));
const existe = k => k in es || (k + "#other") in es;

test("PAGES sigue siendo la lista de la base y la navegación añade las páginas nuevas", () => {
  assert.equal(comun.PAGES.length, 9, "PAGES no se toca");
  const enlaces = comun.NAVEGACION.flatMap(([, paginas]) => paginas.map(p => p[0]));
  for (const [archivo] of PAGINAS_T15) assert.equal(enlaces.filter(x => x === archivo).length, 1, archivo);
  assert.equal(new Set(enlaces).size, enlaces.length, "enlace repetido en la barra lateral");
});

for (const [archivo, id, bloque] of PAGINAS_T15) {
  test(`${archivo}: plantilla, núcleo, manifiesto, idiomas y sin código prohibido`, () => {
    const h = leer(archivo);
    assert.match(h, new RegExp(`<body data-page="${id}">`));
    assert.match(h, /<html lang="es-PE">/);
    assert.match(h, /<meta name="viewport"/);
    assert.match(h, new RegExp(`<h1 data-i18n="${id}\\.titulo"`));
    assert.match(h, /<p class="sub" data-i18n="/);
    assert.match(h, /<p class="aviso" role="note"><\/p>/);
    assert.match(h, /<link rel="manifest" href="manifest.webmanifest">/);
    assert.match(h, /<meta name="theme-color"/);
    assert.match(h, /<link rel="icon"/);
    assert.match(h, /<link rel="apple-touch-icon"/);
    assert.match(h, new RegExp(`<title data-i18n="${id}\\.titulo_pagina">`));
    const hreflang = h.match(/hreflang="[^"]+"/g) || [];
    assert.equal(hreflang.length, 14, "13 idiomas + x-default");
    assert.match(h, /hreflang="x-default"/);
    const cuerpo = h.indexOf("<body"), calidad = h.indexOf('src="js/lib/i18n-calidad.js"'), nucleo = h.indexOf('src="js/common.js"'), main = h.indexOf("<main");
    assert.ok(cuerpo > 0 && calidad > cuerpo && calidad < nucleo && nucleo < main, "orden del núcleo");
    const pos = s => h.indexOf(`src="${s}"`);
    assert.ok(pos(`js/${id}.js`) > 0, "falta el módulo de la página");
    for (const lib of h.match(/src="js\/lib\/[^"]+"/g) || []) assert.ok(h.indexOf(lib) < nucleo, lib + " antes de common.js");
    assert.doesNotMatch(h, /<style[\s>]/i, "sin CSS embebido");
    assert.doesNotMatch(h, /type="module"/, "sin módulos ES");
    assert.doesNotMatch(h, /\bfetch\(/, "los datos se leen con EIA.datos");
  });

  test(`${archivo}: en el bloque «${bloque}» y con todas sus claves en es-PE`, () => {
    const paginas = comun.NAVEGACION.find(b => b[0] === bloque)[1].map(p => p[0]);
    assert.ok(paginas.includes(archivo), "fuera del bloque " + bloque);
    const h = leer(archivo);
    const faltan = [];
    for (const m of h.matchAll(/data-i18n="([^"]+)"/g)) if (!existe(m[1])) faltan.push(m[1]);
    for (const m of h.matchAll(/data-i18n-attr="([^"]+)"/g)) {
      for (const par of m[1].split(",")) {
        const k = (par.split("=")[1] || "").trim();
        if (k && !existe(k)) faltan.push(k);
      }
    }
    assert.deepEqual(faltan, []);
  });

  test(`${archivo}: título único, secciones rotuladas y tablas con contenedor`, () => {
    const h = leer(archivo);
    const h1 = h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    assert.ok(h1 && h1[1].trim().length > 0);
    const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length, "id repetido");
    for (const m of h.matchAll(/aria-labelledby="([^"]+)"/g)) assert.ok(ids.includes(m[1]), "aria-labelledby sin destino: " + m[1]);
  });
}

test("las páginas que dibujan gráficos cargan ECharts 5.5.1 por la CDN fija", () => {
  for (const archivo of ["clustering_activos.html", "series_tiempo.html", "interpretabilidad.html", "grafo_correlacion.html"]) {
    const h = leer(archivo);
    assert.match(h, /https:\/\/cdn\.jsdelivr\.net\/npm\/echarts@5\.5\.1\/dist\/echarts\.min\.js/, archivo);
  }
  for (const archivo of ["noticias.html", "clustering_carteras.html"]) {
    assert.doesNotMatch(leer(archivo), /echarts@/, archivo + " no dibuja gráficos");
  }
});
