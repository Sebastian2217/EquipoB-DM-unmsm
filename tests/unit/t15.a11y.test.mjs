// Accesibilidad de las páginas del T15: cada gráfico tiene tabla y resumen, las señales
// se comunican con palabra y símbolo, y los controles tienen nombre accesible. [T-15]
import test from "node:test";
import assert from "node:assert/strict";
import { leer, leerJSON } from "./_util.mjs";

const GRAFICOS = [
  ["js/clustering_activos.js", 1],
  ["js/series_tiempo.js", 1],
  ["js/interpretabilidad.js", 2],
  ["js/grafo_correlacion.js", 1],
];

test("cada gráfico declara tabla alternativa y resumen textual", () => {
  for (const [archivo, n] of GRAFICOS) {
    const js = leer(archivo);
    const llamadas = (js.match(/EIA\.ui\.grafico\s*\(/g) || []).length;
    assert.equal(llamadas, n, archivo + ": gráficos declarados");
    const tablas = (js.match(/tabla:\s*\(\)\s*=>/g) || []).length;
    const resumenes = (js.match(/resumen:\s*\(\)\s*=>/g) || []).length;
    assert.ok(tablas >= n, archivo + ": falta tabla alternativa");
    assert.ok(resumenes >= n, archivo + ": falta resumen textual");
  }
});

test("las señales usan palabra y símbolo, nunca solo color", () => {
  const noticias = leer("js/noticias.js");
  assert.match(noticias, /EIA\.ui\.chipSenal/);
  assert.match(noticias, /EIA\.ui\.chipConfianza/);
  // Los chips propios llevan un símbolo decorativo y el texto de la etiqueta.
  const chips = [...noticias.matchAll(/class="chip chip-(?:up|dn)"/g)];
  assert.ok(chips.length > 0, "no hay chips de señal");
  for (const m of chips) {
    const fragmento = noticias.slice(m.index, m.index + 320);
    assert.match(fragmento, /aria-hidden="true"/, "chip sin símbolo decorativo");
    assert.match(fragmento, /\$\{esc\(t\(/, "chip sin palabra traducida");
  }
});

test("los controles de las páginas tienen tipo y nombre accesible", () => {
  for (const archivo of ["noticias.html", "clustering_activos.html", "series_tiempo.html", "interpretabilidad.html", "grafo_correlacion.html", "clustering_carteras.html"]) {
    const h = leer(archivo);
    for (const m of h.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
      assert.match(m[1], /type="(button|submit)"/, archivo + ": botón sin tipo");
      assert.ok(m[2].trim().length > 0, archivo + ": botón vacío");
    }
    for (const m of h.matchAll(/<select\b([^>]*)>/g)) {
      assert.match(m[1], /id="[^"]+"/, archivo + ": select sin id");
    }
    for (const m of h.matchAll(/<section class="card"[^>]*>/g)) {
      if (/id="estado"/.test(m[0])) continue; // panel de estado, se anuncia con aria-live al pintarse
      assert.match(m[0], /aria-labelledby=|aria-label=/, archivo + ": sección sin nombre accesible");
    }
  }
});

test("las páginas no esconden información en el color ni usan solo iconos sin texto", () => {
  for (const archivo of ["noticias.html", "clustering_activos.html", "series_tiempo.html", "interpretabilidad.html", "grafo_correlacion.html", "clustering_carteras.html"]) {
    const h = leer(archivo);
    assert.match(h, /role="note"/, archivo + ": falta el hueco del aviso");
    assert.match(h, /<main>/, archivo);
    assert.doesNotMatch(h, /<img(?![^>]*\balt=)/, archivo + ": imagen sin alt");
  }
});

test("los módulos del T15 no escriben a mano las cifras de los contratos", () => {
  const valores = new Set();
  const andar = o => {
    if (typeof o === "number" && Number.isFinite(o)) {
      if (Number.isInteger(o) && Math.abs(o) >= 2000) valores.add(String(o));
      else if (!Number.isInteger(o) && o !== 0.5 && o !== 0.3 && o !== 0.7) valores.add(o.toPrecision(6));
    } else if (Array.isArray(o)) o.forEach(andar);
    else if (o && typeof o === "object") Object.values(o).forEach(andar);
  };
  for (const a of ["11_noticias_calidad", "12_senal_texto", "13_clustering_carteras", "14_clustering_activos",
    "15_series_tiempo", "16_grafo_correlacion", "17_interpretabilidad", "18_regla_cuatro_senales"]) {
    andar(leerJSON("data_real/t15", a + ".json"));
  }
  for (const archivo of ["js/noticias.js", "js/clustering_activos.js", "js/series_tiempo.js", "js/interpretabilidad.js", "js/grafo_correlacion.js", "js/clustering_carteras.js"]) {
    const js = leer(archivo);
    for (const v of valores) assert.ok(!js.includes(v), archivo + ": cifra copiada del contrato: " + v);
  }
});
