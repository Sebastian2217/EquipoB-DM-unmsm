/* Módulo de Clustering de activos (clustering_activos.html) — T9 del T15.
   Dendrograma con ECharts (árbol construido desde los merges publicados), tabla de grupos,
   métricas, sensibilidad del corte y referencias ingenuas. Entrada: t15/14_clustering_activos.json. */
(function (global) {
  "use strict";
  const comun = global.EIA ? global : require("./common.js");
  const EIA = comun.EIA;
  const ARCHIVO = "t15/14_clustering_activos.json";

  /* ═════════════ Modelo de vista (puro) ═════════════ */

  /** Grupos con nombre y tamaño, en el orden del contrato (tamaño descendente y primer ticker). */
  function grupos(d) {
    return (d.grupos || []).map((g, i) => ({ n: i + 1, activos: g.slice(), tamano: g.length }));
  }

  /** Árbol jerárquico para ECharts a partir de los merges de scipy: [idA, idB, altura, tamaño]. */
  function arbol(d) {
    const n = (d.tickers || []).length, nodos = new Map();
    (d.tickers || []).forEach((tk, i) => nodos.set(i, { name: tk }));
    (d.dendrograma && d.dendrograma.merge || []).forEach(([a, b, h], k) => {
      const na = nodos.get(a), nb = nodos.get(b);
      if (!na || !nb) return;
      nodos.set(n + k, { name: " ", value: h, children: [na, nb] });
    });
    const total = (d.dendrograma && d.dendrograma.merge || []).length;
    return total ? nodos.get(n + total - 1) : null;
  }

  function sensibilidad(d) { return (d.sensibilidad_corte || []).slice(); }
  function referencias(d) { return d.referencia_ingenuas || {}; }
  function metricas(d) { return d.metricas || {}; }

  const ClusteringActivos = { grupos, arbol, sensibilidad, referencias, metricas, ARCHIVO };
  if (typeof module !== "undefined" && module.exports) module.exports = ClusteringActivos;
  if (typeof document === "undefined") return;
  global.ClusteringActivos = ClusteringActivos;

  /* ═════════════ Pintado (DOM) ═════════════ */
  const { $, $$ } = comun, esc = EIA.esc, t = (k, p) => EIA.t(k, p);
  const num = (x, d) => EIA.fmt.num(x, d == null ? 3 : d);
  const pct = (x, d) => EIA.fmt.pct(Number(x) * 100, d == null ? 1 : d, { signo: false });
  let D = null;

  function kpi(rotulo, valor, nota) {
    return `<div class="card kpi"><div class="mut">${esc(rotulo)}</div><div class="v">${esc(valor)}</div>${nota ? `<div class="mut">${esc(nota)}</div>` : ""}</div>`;
  }

  function pintarTarjetas() {
    const m = metricas(D.c14);
    $("#tarjetas").innerHTML = [
      kpi(t("clustering_activos.k_grupos"), EIA.fmt.ent(m.grupos), t("clustering_activos.k_tamanos", { lista: (m.tamanos || []).join(" · ") })),
      kpi(t("t15.col_enc"), num(m.ENC)),
      kpi(t("t15.col_mayor"), pct(m.peso_mayor_grupo)),
      kpi(t("t15.col_dos"), pct(m.peso_2_mayores)),
      kpi(t("t15.col_silueta"), num(m.silueta)),
      kpi(t("t15.col_cofenetica"), num(m.cofenetica))
    ].join("");
  }

  function pintarGrupos() {
    const filas = grupos(D.c14);
    EIA.ui.tabla($("#grupos"), {
      id: "tabla-grupos-activos", titulo: t("clustering_activos.grupos_caption"),
      filas, claveFila: f => String(f.n), orden: { clave: "tamano", dir: "desc" },
      columnas: [
        { clave: "n", titulo: t("t15.col_grupo"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "tamano", titulo: t("t15.col_tamano"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "activos", titulo: t("t15.col_activos"), tipo: "texto", ordenable: false, valor: f => f.activos.join(" "), fmt: (v, f) => f.activos.map(x => esc(x)).join(", ") }
      ]
    });
  }

  function pintarDendrograma() {
    const raiz = arbol(D.c14);
    if (!raiz) { $("#dendro").innerHTML = `<p class="mut">${esc(t("clustering_activos.sin_arbol"))}</p>`; return; }
    EIA.ui.grafico($("#dendro"), {
      id: "graf-dendrograma", titulo: t("clustering_activos.dendro_titulo"), alto: 460,
      resumen: () => t("clustering_activos.dendro_resumen", { n: EIA.fmt.ent(metricas(D.c14).grupos), silueta: num(metricas(D.c14).silueta) }),
      opciones: () => ({
        tooltip: { trigger: "item", formatter: p => (p.data && p.data.children ? (p.data.value != null ? t("clustering_activos.union_altura", { altura: num(p.data.value) }) : "") : String(p.name)) },
        series: [{
          type: "tree", data: [raiz], orient: "LR", top: "2%", left: "6%", bottom: "2%", right: "18%",
          symbolSize: 5, initialTreeDepth: -1, expandAndCollapse: false,
          lineStyle: { width: 1 }, label: { position: "left", align: "right", verticalAlign: "middle", fontSize: 10 },
          leaves: { label: { position: "right", align: "left", verticalAlign: "middle", fontSize: 10 } }
        }]
      }),
      tabla: () => {
        const m = metricas(D.c14);
        return {
          id: "tabla-dendro", titulo: t("clustering_activos.dendro_caption"),
          filas: grupos(D.c14), claveFila: f => String(f.n),
          columnas: [
            { clave: "n", titulo: t("t15.col_grupo"), tipo: "num", fmt: v => esc(EIA.fmt.ent(v)) },
            { clave: "tamano", titulo: t("t15.col_tamano"), tipo: "num", fmt: v => esc(EIA.fmt.ent(v)) },
            { clave: "activos", titulo: t("t15.col_activos"), tipo: "texto", valor: f => f.activos.join(" "), fmt: (v, f) => f.activos.map(x => esc(x)).join(", ") }
          ],
          orden: { clave: "tamano", dir: "desc" }, filasResumen: m
        };
      }
    });
  }

  function pintarSensibilidad() {
    const filas = sensibilidad(D.c14);
    EIA.ui.tabla($("#sensibilidad"), {
      id: "tabla-sensibilidad-activos", titulo: t("clustering_activos.sensibilidad_caption"),
      filas, claveFila: f => String(f.corte), orden: { clave: "corte", dir: "asc" },
      columnas: [
        { clave: "corte", titulo: t("t15.col_corte"), tipo: "num", ordenable: true, fmt: v => esc(num(v, 1)) },
        { clave: "grupos", titulo: t("t15.col_grupos"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "ENC", titulo: t("t15.col_enc"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "peso_mayor_grupo", titulo: t("t15.col_mayor"), tipo: "num", ordenable: true, fmt: v => esc(pct(v)) },
        { clave: "silueta", titulo: t("t15.col_silueta"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) }
      ]
    });
  }

  function pintarReferencias() {
    const r = referencias(D.c14), s = r.sector_declarado, a = r.aleatoria_mismos_tamanos;
    const partes = [];
    if (s) partes.push(`<p>${esc(t("clustering_activos.ref_sector", {
      grupos: EIA.fmt.ent((s.grupos || []).length), enc: num(s.metricas.ENC), silueta: num(s.metricas.silueta)
    }))}</p>`);
    if (a) partes.push(`<p>${esc(t("clustering_activos.ref_aleatoria", {
      n: EIA.fmt.ent(a.repeticiones), media: num(a.silueta_media), p95: num(a.silueta_p95), p: num(a.p_valor_silueta)
    }))}</p>`);
    $("#referencias").innerHTML = partes.join("") || `<p class="mut">${esc(t("t15.sin_datos_titulo"))}</p>`;
  }

  function pintarLectura() {
    $("#lectura").innerHTML = `<li>${esc(t("clustering_activos.lectura_texto"))}</li>`;
  }

  function pintar(datos) {
    D = datos;
    if (D.sinDatos) {
      $("#estado").hidden = false;
      $("#estado").innerHTML = EIA.ui.vacio({ icono: "alerta", titulo: t("t15.sin_datos_titulo"), texto: t("t15.sin_datos_texto") });
      ["#tarjetas", "#dendro", "#grupos", "#sensibilidad", "#referencias", "#lectura"].forEach(s => { const n = $(s); if (n) n.innerHTML = ""; });
      return;
    }
    $("#estado").hidden = true; $("#estado").innerHTML = "";
    pintarTarjetas(); pintarDendrograma(); pintarGrupos(); pintarSensibilidad(); pintarReferencias(); pintarLectura();
  }

  EIA.modulo({
    id: "clustering_activos",
    fuente: "t15",
    async cargar() {
      try { return { c14: await EIA.datos(ARCHIVO, { modo: "real" }) }; }
      catch (e) { return { sinDatos: true, error: e }; }
    },
    pintar
  });
})(typeof window !== "undefined" ? window : globalThis);
