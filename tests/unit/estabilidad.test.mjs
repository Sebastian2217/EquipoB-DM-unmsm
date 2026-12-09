// Estabilidad visual (Spec W14 G.5.3, T-121): lo que dejaba el CLS en 0,68 / 0,76 no debe volver. La medición real es
// tools/medir_web.mjs (laboratorio); estas pruebas protegen las causas que se corrigieron, en cada página y en el CSS.
import test from "node:test";
import assert from "node:assert/strict";
import { leer, PAGINAS_SITIO } from "./_util.mjs";

const css = leer("css", "styles.css");

for (const archivo of PAGINAS_SITIO) {
  const h = leer(archivo);
  test(`${archivo}: el núcleo se carga al inicio del <body>, antes de <main> (el shell sale en la primera pintura)`, () => {
    const body = h.indexOf("<body"), comun = h.indexOf('src="js/common.js"'), main = h.indexOf("<main");
    assert.ok(body > 0 && comun > body && comun < main, "common.js entre <body> y <main>");
    for (const lib of h.match(/src="js\/lib\/[^"]+"/g) || []) assert.ok(h.indexOf(lib) < comun, lib + " antes de common.js");
  });
  test(`${archivo}: el aviso de simulación tiene su hueco reservado en el HTML`, () => {
    assert.match(h, /<p class="aviso" role="note"><\/p>/);
    assert.doesNotMatch(h, /data-esqueleto=/, "el esqueleto insertado ya no se usa");
  });
}

test("CSS: la carga no oculta el contenido con display:none ni inserta un esqueleto aparte", () => {
  assert.doesNotMatch(css, /main\.cargando[^{]*\{[^}]*display:\s*none/);
  assert.doesNotMatch(css, /\.esqueleto-pagina/);
  // La primera carga lo deja invisible en su lugar (visibility), no fuera del flujo
  assert.match(css, /html\.carga-inicial main > [^{]+\{\s*visibility:\s*hidden;\s*\}/);
});

test("CSS: alto reservado para la cinta, el aviso y el pie; la barra de desplazamiento no corre el contenido", () => {
  assert.match(css, /\.cinta \{[^}]*height:\s*calc\(/, "la cinta tiene alto fijo");
  assert.match(css, /\.aviso:empty \{[^}]*min-height/, "el hueco del aviso reserva su línea");
  assert.match(css, /main \{[^}]*min-height:\s*100vh/, "el pie empieza fuera de la vista");
  assert.match(css, /html \{[^}]*scrollbar-gutter:\s*stable/);
  assert.match(css, /\.franja-tour \{[^}]*position:\s*fixed/, "la franja del recorrido no entra en el flujo");
});

test("CSS: objetivos de 24 px (casillas, opciones y enlaces de tabla)", () => {
  assert.match(css, /input\[type="checkbox"\], input\[type="radio"\] \{[^}]*width:\s*1\.5rem;[^}]*height:\s*1\.5rem/);
  assert.doesNotMatch(css, /\.opcion input \{[^}]*width:\s*auto/, "las opciones no achican el radio");
  assert.match(css, /table a \{[^}]*min-width:\s*1\.5rem/);
});

test("Núcleo: el shell se monta en cuanto hay <body> y la primera carga termina siempre", () => {
  const js = leer("js", "common.js");
  assert.match(js, /function montarShellTemprano\(\)/);
  assert.match(js, /montarShellTemprano\(\); \/\/ ya hay <body>/);
  assert.match(js, /classList\.add\("carga-inicial"\)/);
  assert.match(js, /setTimeout\(finCargaInicial, 10000\)/, "respaldo si algo falla");
  assert.match(js, /if \(vuelta === _vuelta\) finCargaInicial\(\);/, "al terminar el módulo, con éxito o con error");
});
