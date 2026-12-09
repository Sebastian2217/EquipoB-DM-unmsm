// Contratos del Tema 15 (TG15): los 8 JSON existen, parsean y conservan sus invariantes.
// Misma lógica que py/verificar_t15.py, sin reentrenar. [T-15]
import test from "node:test";
import assert from "node:assert/strict";
import { leerJSON } from "./_util.mjs";

const once = leerJSON("data_real/t15/11_noticias_calidad.json");
const doce = leerJSON("data_real/t15/12_senal_texto.json");
const trece = leerJSON("data_real/t15/13_clustering_carteras.json");
const catorce = leerJSON("data_real/t15/14_clustering_activos.json");
const quince = leerJSON("data_real/t15/15_series_tiempo.json");
const dieciseis = leerJSON("data_real/t15/16_grafo_correlacion.json");
const diecisiete = leerJSON("data_real/t15/17_interpretabilidad.json");
const dieciocho = leerJSON("data_real/t15/18_regla_cuatro_senales.json");
const universo = leerJSON("data_real/01_universo_tickers.json");
const tickers = universo.map(a => a.ticker || a).sort();

const particion = (grupos, lista) => {
  const planos = grupos.flat().sort();
  assert.deepEqual(planos, lista.slice().sort(), "la partición no cubre el universo exactamente una vez");
  assert.equal(new Set(planos).size, planos.length, "activo repetido en la partición");
};

test("M1 · 11_noticias_calidad: corpus, cobertura y tabla por activo", () => {
  assert.ok(once.fecha_corte && once.corpus && Array.isArray(once.tabla_activos));
  const c = once.corpus;
  assert.ok(c.documentos >= c.documentos_unicos, "los únicos no pueden superar los totales");
  assert.ok(c.documentos_unicos > 0 && c.n_fuentes > 0);
  assert.ok(c.pct_repeticion_global >= 0 && c.pct_repeticion_global <= 1);
  assert.equal(once.tabla_activos.length, tickers.length);
  assert.deepEqual(once.tabla_activos.map(f => f.ticker).sort(), tickers);
  for (const f of once.tabla_activos) {
    assert.ok(f.documentos >= f.documentos_unicos && f.documentos_unicos > 0, f.ticker);
    assert.ok(f.fuentes > 0 && f.pct_ultimos_7d >= 0 && f.pct_ultimos_7d <= 1, f.ticker);
    assert.equal(typeof f.baja_confianza, "boolean");
  }
  assert.ok(once.cobertura.min <= once.cobertura.mediana && once.cobertura.mediana <= once.cobertura.max);
  assert.ok(tickers.includes(once.cobertura.activo_menos_cubierto));
  assert.ok(Array.isArray(once.ejemplos_casi_duplicados) && once.ejemplos_casi_duplicados.length > 0);
  for (const e of once.ejemplos_casi_duplicados) {
    assert.ok(e.coseno >= 0.9 && e.coseno <= 1, "coseno fuera del umbral");
    assert.ok(e.a && e.b && e.fuente_a && e.fuente_b);
  }
});

test("M2 · 12_senal_texto: cinco motores, señales binarias y ablación", () => {
  const claves = Object.keys(doce.motores || {});
  assert.equal(claves.length, 5, "deben compararse cinco motores");
  for (const k of claves) {
    const m = doce.motores[k];
    for (const campo of ["cobertura", "exactitud", "exactitud_balanceada", "f1_macro", "exactitud_sobre_todos"]) {
      assert.ok(m[campo] >= 0 && m[campo] <= 1, k + ": " + campo);
    }
  }
  assert.match(doce.motores.distilroberta_financiero.modelo, /distilroberta/i);
  assert.equal(doce.quinto_motor.modelo, doce.motores.distilroberta_financiero.modelo);
  assert.equal(Object.keys(doce.activos).length, tickers.length);
  assert.deepEqual(Object.keys(doce.activos).sort(), tickers);
  for (const [tk, a] of Object.entries(doce.activos)) {
    assert.ok(["SUBE", "BAJA"].includes(a.senal), tk + ": señal no binaria");
    assert.ok(a.prob_texto >= 0 && a.prob_texto <= 1, tk + ": probabilidad");
    assert.ok(a.n_docs > 0 && ["alta", "media", "baja"].includes(a.confianza), tk);
  }
  assert.ok(doce.ablacion);
  assert.ok(doce.ablacion.n_train > 0 && doce.ablacion.n_test > 0);
  assert.ok(doce.validacion_prospectiva.minimo_dias > 0);
  assert.equal(typeof doce.validacion_prospectiva.puede_concluir, "boolean");
  assert.equal(doce.validacion_prospectiva.puede_concluir, doce.validacion_prospectiva.instantaneas_prospectivas >= doce.validacion_prospectiva.minimo_dias);
});

test("M4 · 13_clustering_carteras: cinco carteras y tolerancia declarada", () => {
  const nombres = Object.keys(trece.carteras);
  assert.equal(nombres.length, 5);
  assert.equal(trece.contrato.corte, 0.5);
  assert.equal(trece.contrato.tolerancia, 1e-6);
  assert.match(trece.contrato.distancia, /1 - correlaci/i);
  for (const [nombre, c] of Object.entries(trece.carteras)) {
    assert.ok(c.activos > 0 && c.grupos > 0, nombre);
    assert.ok(c.ENC >= 1 && c.ENC <= c.activos + 1e-9, nombre + ": ENC");
    for (const k of ["peso_mayor_grupo", "peso_2_mayores"]) assert.ok(c[k] > 0 && c[k] <= 1, nombre + ": " + k);
    assert.ok(c.peso_2_mayores >= c.peso_mayor_grupo, nombre);
    assert.ok(Array.isArray(c.detalle_grupos) && c.detalle_grupos.length === c.grupos, nombre);
    assert.equal(Object.keys(c.pesos_usados).length, c.activos, nombre + ": pesos");
    const suma = Object.values(c.pesos_usados).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(suma - 1) < 1e-4, nombre + ": los pesos deben sumar 1 (redondeo del contrato)");
    assert.ok(c.cofenetica >= -1 && c.cofenetica <= 1 && c.silueta >= -1 && c.silueta <= 1, nombre);
  }
  assert.equal(trece.quinta_cartera.nombre, "Pesos iguales (26)");
  assert.equal(trece.sensibilidad_corte.length, trece.carteras && 15);
  const cortes = new Set(trece.sensibilidad_corte.map(f => f.corte));
  assert.deepEqual([...cortes].sort((a, b) => a - b), [0.3, 0.5, 0.7]);
});

test("T9 · 14_clustering_activos: partición, dendrograma y métricas", () => {
  assert.equal(catorce.tickers.length, tickers.length);
  assert.deepEqual(catorce.tickers.slice().sort(), tickers);
  particion(catorce.grupos, tickers);
  assert.equal(catorce.metricas.grupos, catorce.grupos.length);
  assert.deepEqual(catorce.metricas.tamanos.slice().sort((a, b) => a - b), catorce.grupos.map(g => g.length).sort((a, b) => a - b));
  assert.equal(catorce.dendrograma.merge.length, tickers.length - 1);
  for (const m of catorce.dendrograma.merge) assert.equal(m.length, 4);
  assert.deepEqual(catorce.sensibilidad_corte.map(f => f.corte), [0.3, 0.5, 0.7]);
  const aleatoria = catorce.referencia_ingenuas.aleatoria_mismos_tamanos;
  assert.ok(aleatoria.repeticiones >= 100 && aleatoria.p_valor_silueta >= 0 && aleatoria.p_valor_silueta <= 1);
  assert.ok(catorce.referencia_ingenuas.sector_declarado.metricas);
});

test("T10 · 15_series_tiempo: 26 activos con serie, métricas y referencia", () => {
  assert.equal(quince.activos.length, tickers.length);
  assert.deepEqual(quince.activos.map(a => a.ticker).sort(), tickers);
  for (const a of quince.activos) {
    assert.ok(a.serie.length >= quince.metodo.inicio_prueba, a.ticker + ": serie corta");
    for (const p of a.serie) assert.ok(p.fecha && Number.isFinite(p.cierre) && Number.isFinite(p.media) && Number.isFinite(p.banda_inf) && Number.isFinite(p.banda_sup), a.ticker);
    assert.ok(a.n_prueba > 0 && a.n_observaciones >= a.n_prueba, a.ticker);
    for (const k of ["mae_modelo", "rmse_modelo", "mae_persistencia", "rmse_persistencia"]) assert.ok(a[k] >= 0, a.ticker + ": " + k);
    assert.ok(a.cobertura_banda >= 0 && a.cobertura_banda <= 1, a.ticker);
  }
  assert.equal(quince.resumen.activos, quince.activos.length);
  assert.equal(quince.metodo.referencia.includes("persistencia"), true);
});

test("T11 · 16_grafo_correlacion: nodos, aristas, comunidades y umbrales", () => {
  assert.equal(dieciseis.nodos.length, tickers.length);
  assert.deepEqual(dieciseis.nodos.map(n => n.ticker).sort(), tickers);
  for (const n of dieciseis.nodos) {
    assert.ok(n.grado >= 0 && n.fuerza >= 0 && n.intermediacion >= 0 && n.intermediacion <= 1, n.ticker);
  }
  particion(dieciseis.comunidades, tickers);
  for (const a of dieciseis.aristas) {
    assert.ok(tickers.includes(a.a) && tickers.includes(a.b) && a.a !== a.b);
    assert.ok(a.correlacion >= dieciseis.metodo.umbral && a.correlacion <= 1, "arista por debajo del umbral");
  }
  assert.equal(dieciseis.resumen.nodos, dieciseis.nodos.length);
  assert.equal(dieciseis.resumen.aristas, dieciseis.aristas.length);
  assert.ok(tickers.includes(dieciseis.resumen.nodo_mas_central));
  for (const k of ["0.3", "0.5", "0.7"]) assert.ok(Number.isInteger(dieciseis.referencia_ingenuas.umbral_alternativo[k]));
});

test("T14 · 17_interpretabilidad: coeficientes, muestra y referencias", () => {
  assert.ok(diecisiete.coeficientes.length >= 2);
  for (const f of diecisiete.coeficientes) {
    assert.ok(f.caracteristica && Number.isFinite(f.coeficiente) && Number.isFinite(f.razon_momios));
    assert.ok(Number.isFinite(f.importancia_permutacion) && f.importancia_sd >= 0);
  }
  assert.equal(new Set(diecisiete.coeficientes.map(f => f.caracteristica)).size, diecisiete.coeficientes.length);
  assert.ok(diecisiete.muestra.filas === diecisiete.muestra.train + diecisiete.muestra.test);
  assert.ok(diecisiete.metricas.auc >= 0 && diecisiete.metricas.auc <= 1);
  assert.ok(diecisiete.metodo.horizonte_sesiones > 0 && diecisiete.metodo.ventana_caracteristicas > 0);
  assert.ok(diecisiete.referencia_ingenuas.siempre_sube && diecisiete.referencia_ingenuas.momento_20_positivo);
});

test("M3 · 18_regla_cuatro_senales: votos, apoyo y permutación", () => {
  assert.equal(dieciocho.filas.length, tickers.length);
  assert.deepEqual(dieciocho.filas.map(f => f.ticker).sort(), tickers);
  for (const f of dieciocho.filas) {
    assert.ok(["SUBE", "BAJA"].includes(f.rec3) && ["SUBE", "BAJA"].includes(f.rec4), f.ticker);
    for (const v of ["clasificadores", "regresion", "tendencia", "texto"]) assert.equal(typeof f[v], "boolean", f.ticker + ": " + v);
    assert.ok(f.apoyo3 >= 1 && f.apoyo3 <= 3 && f.apoyo4 >= 1 && f.apoyo4 <= 4, f.ticker);
    assert.equal(typeof f.cambia, "boolean");
  }
  assert.equal(dieciocho.regla.votos, 4);
  assert.equal(dieciocho.resumen.cambios, dieciocho.filas.filter(f => f.cambia).length);
  assert.equal(dieciocho.permutacion.cambios_reales, dieciocho.resumen.cambios);
  assert.ok(dieciocho.permutacion.barajadas > 0 && dieciocho.permutacion.p_valor >= 0 && dieciocho.permutacion.p_valor <= 1);
  assert.equal(dieciocho.permutacion.semilla, 2026);
});
