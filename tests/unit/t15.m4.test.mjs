// M4 en el navegador: el recálculo desde la matriz 04 debe coincidir con t15/13 a 1e-6.
// Usa la misma utilidad pura que la página (js/lib/t15.js). [T-15]
import test from "node:test";
import assert from "node:assert/strict";
import T15 from "../../js/lib/t15.js";
import CC from "../../js/clustering_carteras.js";
import { leerJSON } from "./_util.mjs";

const c13 = leerJSON("data_real/t15/13_clustering_carteras.json");
const c04 = leerJSON("data_real/04_matriz_correlacion_covarianza.json");
const c07 = leerJSON("data_real/07_optimizador_markowitz_nsga.json");
const c08 = leerJSON("data_real/08_portafolios_3_niveles_riesgo.json");
const TOL = c13.contrato.tolerancia;

test("las cinco carteras se reconstruyen y coinciden con el contrato", () => {
  const R = CC.recalcular(c13, c04, c08, c07);
  assert.equal(R.length, 5);
  for (const r of R) {
    assert.ok(r.pesos, r.nombre + ": sin pesos");
    assert.ok(r.calc, r.nombre + ": sin recálculo");
    assert.deepEqual(r.dif, [], r.nombre + ": discrepancias " + JSON.stringify(r.dif));
    assert.equal(r.coincide, true, r.nombre);
    for (const k of ["activos", "grupos", "ENC", "peso_mayor_grupo", "peso_2_mayores", "DR", "corr_media_pond", "cofenetica", "silueta", "volatilidad_anual_pct"]) {
      assert.ok(Math.abs(Number(r.calc[k]) - Number(r.publicado[k])) <= TOL, r.nombre + " · " + k);
    }
  }
});

test("las métricas publicadas son internamente coherentes", () => {
  for (const [nombre, m] of Object.entries(c13.carteras)) {
    const suma = Object.values(m.pesos_usados).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(m.ENC - 1 / m.detalle_grupos.reduce((s, g) => {
      const peso = g.reduce((x, tk) => x + m.pesos_usados[tk] / suma, 0);
      return s + peso * peso;
    }, 0)) <= 1e-4, nombre + ": ENC no sale de los pesos de grupo (redondeo del contrato)");
    assert.ok(Math.abs(suma - 1) <= 1e-4, nombre + ": pesos (redondeo del contrato)");
    assert.ok(m.peso_2_mayores >= m.peso_mayor_grupo, nombre);
  }
});

test("una diferencia mayor que la tolerancia se detecta y se informa", () => {
  const publicado = Object.assign({}, c13.carteras.Conservador, { ENC: c13.carteras.Conservador.ENC + 0.01 });
  const calc = T15.metricasCartera(c13.carteras.Conservador.pesos_usados, c04.tickers, c04.correlacion, c04.covarianza_anual, c13.contrato.corte);
  const dif = T15.compararMetricas(calc, publicado, TOL);
  assert.ok(dif.some(d => d.campo === "ENC"));
  assert.ok(dif.find(d => d.campo === "ENC").diferencia > TOL);
});

test("la partición del corte es exacta y no repite activos", () => {
  const dist = T15.distanciasDesdeCorrelacion(c04.correlacion);
  const merges = T15.linkagePromedio(dist);
  const grupos = T15.etiquetasCorte(merges, c04.tickers.length, c13.contrato.corte);
  const planos = grupos.flat().sort((a, b) => a - b);
  assert.deepEqual(planos, c04.tickers.map((_, i) => i));
  assert.equal(new Set(planos).size, planos.length);
});

test("cortes distintos no cambian el número de hojas ni dejan grupos vacíos", () => {
  const dist = T15.distanciasDesdeCorrelacion(c04.correlacion);
  const merges = T15.linkagePromedio(dist);
  for (const corte of [0.3, 0.5, 0.7]) {
    const grupos = T15.etiquetasCorte(merges, c04.tickers.length, corte);
    assert.equal(grupos.flat().length, c04.tickers.length, "corte " + corte);
    assert.ok(grupos.every(g => g.length > 0));
  }
});

test("las carteras base salen de los contratos 07 y 08", () => {
  const base = T15.carterasBase(c04.tickers, c08, c07);
  for (const nombre of Object.keys(c13.carteras)) assert.ok(base[nombre], "falta " + nombre);
  for (const nombre of Object.keys(base)) {
    const suma = Object.values(base[nombre]).reduce((a, b) => a + Number(b), 0);
    assert.ok(Math.abs(suma - 1) <= 1e-9, nombre + ": suma de pesos");
    assert.equal(T15.comprobarPesos(base[nombre]).n, Object.keys(base[nombre]).length);
  }
});
