/* Utilidades puras del Tema 15 (TG15 · Investing AI).
   Se usan en el navegador (dendrogramas, clustering de carteras y métricas de
   diversificación) y en las pruebas de Node, sin duplicar fórmulas.
   Python es la fuente de los contratos; aquí solo se recalcula lo que la página
   debe poder comprobar en el navegador.
   Comentarios en español, sin módulos ES: script clásico en formato dual. */
(function (global) {
  "use strict";

  const EPS = 1e-12;

  /** Media aritmética; null si la lista está vacía. */
  function media(valores) {
    const v = valores.filter(x => Number.isFinite(x));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  }

  /** Mediana; null si la lista está vacía. */
  function mediana(valores) {
    const v = valores.filter(x => Number.isFinite(x)).slice().sort((a, b) => a - b);
    if (!v.length) return null;
    const m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  }

  /** Matriz de distancias 1 − correlación, recortada a [0, 2] y con diagonal 0. */
  function distanciasDesdeCorrelacion(corr, indices) {
    const idx = indices || corr.map((_, i) => i);
    return idx.map(i => idx.map(j => {
      if (i === j) return 0;
      return Math.max(0, Math.min(2, 1 - Number(corr[i][j])));
    }));
  }

  /** Submatriz cuadrada de una matriz por índices. */
  function submatriz(m, indices) {
    return indices.map(i => indices.map(j => Number(m[i][j])));
  }

  /** Enlace promedio (average linkage) sobre una matriz de distancias.
      Devuelve los merges con el mismo formato de scipy: [idA, idB, altura, tamaño].
      Las hojas son 0…n−1 y cada merge nuevo recibe n + su posición. */
  function linkagePromedio(dist) {
    const n = dist.length;
    if (n < 2) return [];
    // Hasta 2n−1 clústeres (hojas + merges): matriz dispersa por id.
    const D = Array.from({ length: 2 * n - 1 }, () => Array(2 * n - 1).fill(0));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) D[i][j] = dist[i][j];
    let activos = Array.from({ length: n }, (_, i) => i);
    let tam = new Map(activos.map(i => [i, 1]));
    const merges = [];
    let siguiente = n;

    while (activos.length > 1) {
      let mejor = null, ai = -1, bi = -1;
      for (let a = 0; a < activos.length; a++) {
        for (let b = a + 1; b < activos.length; b++) {
          const d = D[activos[a]][activos[b]];
          if (mejor === null || d < mejor - EPS) { mejor = d; ai = a; bi = b; }
        }
      }
      const idA = activos[ai], idB = activos[bi], h = mejor;
      const na = tam.get(idA), nb = tam.get(idB), total = na + nb;
      const nuevo = siguiente++;

      // Distancia promedio ponderada por tamaños a cada clúster que queda
      for (const idK of activos) {
        if (idK === idA || idK === idB) continue;
        const d = (na * D[idA][idK] + nb * D[idB][idK]) / total;
        D[nuevo][idK] = D[idK][nuevo] = d;
      }
      tam.set(nuevo, total);
      merges.push([idA, idB, h, total]);
      // Reemplaza A por el clúster nuevo y elimina B
      activos[ai] = nuevo;
      activos.splice(bi, 1);
    }
    return merges;
  }

  /** Etiquetas planas al cortar el dendrograma a una altura (criterio «distance»
      de scipy: se unen los merges con altura ≤ corte). */
  function etiquetasCorte(merges, n, corte) {
    const padre = Array.from({ length: n }, (_, i) => i);
    const buscar = x => { while (padre[x] !== x) { padre[x] = padre[padre[x]]; x = padre[x]; } return x; };
    const unir = (a, b) => { const ra = buscar(a), rb = buscar(b); if (ra !== rb) padre[rb] = ra; };
    const hojas = new Map(Array.from({ length: n }, (_, i) => [i, [i]]));
    merges.forEach(([a, b, h], k) => {
      const ma = hojas.get(a) || [a], mb = hojas.get(b) || [b];
      if (h <= corte + EPS) {
        for (let i = 1; i < mb.length; i++) unir(mb[0], mb[i]);
        for (let i = 1; i < ma.length; i++) unir(ma[0], ma[i]);
        if (ma.length && mb.length) unir(ma[0], mb[0]);
      }
      hojas.set(n + k, ma.concat(mb)); // los ids nuevos no se consultan después
    });
    const grupos = new Map();
    for (let i = 0; i < n; i++) {
      const r = buscar(i);
      if (!grupos.has(r)) grupos.set(r, []);
      grupos.get(r).push(i);
    }
    return Array.from(grupos.values()).map(g => g.slice().sort((a, b) => a - b));
  }

  /** Grupos de activos con nombres, ordenados como en el pipeline: tamaño desc y primer ticker. */
  function gruposDeActivos(merges, tickers, corte) {
    const grupos = etiquetasCorte(merges, tickers.length, corte).map(g => g.map(i => tickers[i]));
    return grupos.sort((a, b) => (b.length - a.length) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  }

  /** Matriz de distancias cofenéticas a partir de los merges. */
  function distanciasCofeneticas(merges, n) {
    const D = Array.from({ length: n }, () => Array(n).fill(0));
    const hojas = new Map(Array.from({ length: n }, (_, i) => [i, [i]]));
    merges.forEach(([a, b, h], k) => {
      const ma = hojas.get(a) || [a], mb = hojas.get(b) || [b];
      for (const i of ma) for (const j of mb) { D[i][j] = D[j][i] = h; }
      hojas.set(n + k, ma.concat(mb));
    });
    return D;
  }

  /** Correlación de Pearson entre dos vectores; null si alguno es constante. */
  function pearson(x, y) {
    const n = Math.min(x.length, y.length);
    if (!n) return null;
    const mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) {
      const dx = x[i] - mx, dy = y[i] - my;
      sxy += dx * dy; sxx += dx * dx; syy += dy * dy;
    }
    return (sxx > 0 && syy > 0) ? sxy / Math.sqrt(sxx * syy) : null;
  }

  /** Correlación cofenética (la misma definición de scipy.cophenet). */
  function cofenetica(merges, dist, n) {
    const cof = distanciasCofeneticas(merges, n), a = [], b = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { a.push(dist[i][j]); b.push(cof[i][j]); }
    return pearson(a, b);
  }

  /** Silueta con distancia precomputada (equivalente a sklearn.metrics.silhouette_score). */
  function silueta(dist, grupos) {
    const n = dist.length, etiqueta = Array(n).fill(-1);
    grupos.forEach((g, k) => g.forEach(i => { etiqueta[i] = k; }));
    if (grupos.length < 2 || grupos.length >= n) return null;
    const valores = [];
    for (let i = 0; i < n; i++) {
      const propios = grupos[etiqueta[i]].filter(j => j !== i);
      if (!propios.length) { valores.push(0); continue; }
      const a = media(propios.map(j => dist[i][j]));
      let b = Infinity;
      for (let k = 0; k < grupos.length; k++) {
        if (k === etiqueta[i]) continue;
        const otros = grupos[k].filter(j => j !== i);
        if (otros.length) b = Math.min(b, media(otros.map(j => dist[i][j])));
      }
      const m = Math.max(a, b);
      valores.push(m > 0 ? (b - a) / m : 0);
    }
    return media(valores);
  }

  /** Métricas de una cartera. `pesos` es un objeto ticker → peso (no necesariamente suma 1).
      `tickers`, `corr` y `cov` son el universo completo de la matriz 04. */
  function metricasCartera(pesos, tickers, corr, cov, corte) {
    const w0 = tickers.map(tk => Number(pesos[tk] || 0));
    const suma = w0.reduce((a, b) => a + b, 0);
    if (!(suma > 0)) return null;
    const w = w0.map(x => x / suma);
    const presentes = [];
    for (let i = 0; i < w.length; i++) if (w[i] > 0) presentes.push(i);
    const activos = presentes.map(i => tickers[i]);
    const wp = presentes.map(i => w[i]);
    const C = submatriz(corr, presentes), S = submatriz(cov, presentes);
    const n = presentes.length;
    const dist = distanciasDesdeCorrelacion(C);
    const merges = linkagePromedio(dist);
    const idxGrupos = etiquetasCorte(merges, n, corte);
    const grupos = idxGrupos.map(g => g.map(i => activos[i]));
    grupos.sort((a, b) => (b.length - a.length) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

    // Pesos de grupo normalizados sobre los activos con peso.
    const wg = grupos.map(g => g.reduce((s, tk) => s + (pesos[tk] || 0) / suma, 0));
    const sumaWg = wg.reduce((a, b) => a + b, 0);
    const wgn = wg.map(x => x / sumaWg);
    const ordenados = wgn.slice().sort((a, b) => b - a);

    // Volatilidad de la cartera: wᵀ Σ w.
    let varianza = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) varianza += wp[i] * wp[j] * S[i][j];
    const vol = Math.sqrt(Math.max(varianza, 0));
    const vols = S.map((fila, i) => Math.sqrt(Math.max(fila[i], 0)));

    // Correlación media ponderada sin la diagonal (como m4_carteras.py).
    let num = 0, den = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      num += wp[i] * wp[j] * C[i][j];
      den += wp[i] * wp[j];
    }
    const diag = wp.reduce((s, x) => s + x * x, 0);
    const corrMedia = (den - diag) > EPS ? (num - diag) / (den - diag) : null;

    return {
      activos: n,
      grupos: grupos.length,
      ENC: 1 / wgn.reduce((s, x) => s + x * x, 0),
      peso_mayor_grupo: ordenados[0],
      peso_2_mayores: ordenados.slice(0, 2).reduce((a, b) => a + b, 0),
      DR: vol > 0 ? wp.reduce((s, x, i) => s + x * vols[i], 0) / vol : null,
      corr_media_pond: corrMedia,
      cofenetica: cofenetica(merges, dist, n),
      silueta: silueta(dist, idxGrupos),
      volatilidad_anual_pct: 100 * vol,
      detalle_grupos: grupos,
      pesos_usados: Object.fromEntries(activos.map((tk, i) => [tk, wp[i]])),
      merges
    };
  }

  /** Carteras que el sistema ya genera: tres niveles, Markowitz de máximo Sharpe y pesos iguales. */
  function carterasBase(tickers, c08, c07) {
    const salida = {};
    for (const nivel of c08.niveles || []) salida[nivel.nivel] = Object.assign({}, nivel.pesos);
    const elegibles = c07.markowitz_elegibles || [];
    if (elegibles.length) {
      const mejor = elegibles.slice().sort((a, b) => Number(b.sharpe) - Number(a.sharpe))[0];
      salida["Markowitz (máx. Sharpe)"] = Object.assign({}, mejor.pesos);
    }
    const iguales = {};
    for (const tk of tickers) iguales[tk] = 1 / tickers.length;
    salida["Pesos iguales (26)"] = iguales;
    return salida;
  }

  /** Compara números calculados con los publicados. Devuelve la lista de discrepancias. */
  function compararMetricas(calc, publicado, tolerancia) {
    const tol = tolerancia == null ? 1e-6 : tolerancia;
    const campos = ["activos", "grupos", "ENC", "peso_mayor_grupo", "peso_2_mayores", "DR",
      "corr_media_pond", "cofenetica", "silueta", "volatilidad_anual_pct"];
    const diferencias = [];
    for (const k of campos) {
      const a = calc ? calc[k] : null, b = publicado ? publicado[k] : null;
      if (a == null && b == null) continue;
      if (a == null || b == null || !Number.isFinite(Number(a)) || !Number.isFinite(Number(b))) {
        if (a !== b) diferencias.push({ campo: k, navegador: a, archivo: b, diferencia: null });
        continue;
      }
      const d = Math.abs(Number(a) - Number(b));
      if (d > tol) diferencias.push({ campo: k, navegador: Number(a), archivo: Number(b), diferencia: d });
    }
    return diferencias;
  }

  /** Suma de pesos y máximo, para la comprobación visible de una cartera. */
  function comprobarPesos(pesos) {
    const valores = Object.values(pesos || {}).map(Number);
    return { suma: valores.reduce((a, b) => a + b, 0), maximo: valores.length ? Math.max.apply(null, valores) : 0, n: valores.length };
  }

  const T15 = {
    media, mediana, distanciasDesdeCorrelacion, submatriz, linkagePromedio, etiquetasCorte,
    gruposDeActivos, distanciasCofeneticas, pearson, cofenetica, silueta, metricasCartera,
    carterasBase, compararMetricas, comprobarPesos, EPS
  };
  if (typeof module !== "undefined" && module.exports) module.exports = T15;
  global.T15 = T15;
})(typeof window !== "undefined" ? window : globalThis);
