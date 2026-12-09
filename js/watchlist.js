/* Módulo Watchlist y alertas (watchlist.html) — heredado de la Semana 4 y ampliado (R-HER-02, PLAN_MAESTRO §8.3 M2).
   Estructura del módulo de referencia: modelo de vista puro + pintado + EIA.modulo.
   Entradas: 10 (precios y variaciones), 11 (watchlist inicial y alertas iniciales) y 02 (minigráficos).
   La watchlist se guarda en eia_watch (la comparten todos los módulos) y las alertas en eia_alertas (eia_alertas_real
   en el Modo real, porque sus umbrales dependen de los precios). */
(function (global) {
  "use strict";
  const comun = global.EIA ? global : require("./common.js");
  const EIA = comun.EIA;
  const ARCHIVO_MERCADO = "10_dashboard_mercado.json", ARCHIVO_DEMO = "11_watchlist_alertas_portafolio_demo.json", ARCHIVO_CIERRES = "02_precios_sinteticos_504d.json";
  const SESIONES_MINIGRAFICO = 60;                    // la base del profesor muestra las últimas 60 sesiones
  const TIPOS = ["precio_sobre", "precio_bajo", "var_1d_menor_a_pct", "var_1d_mayor_a_pct"];

  /* ═════════════ Modelo de vista (puro) ═════════════ */

  // Reglas y alertas iniciales: en el núcleo (EIA.alertas), para que el centro de notificaciones avise en cualquier página
  const alertaDisparada = (a, activo) => EIA.alertas.disparada(a, activo);
  const alertasIniciales = c11 => EIA.alertas.iniciales(c11);
  function validarAlerta(a, tickers) {
    const e = {};
    if (!tickers.includes(a.ticker)) e.ticker = "ticker";
    if (!TIPOS.includes(a.tipo)) e.tipo = "tipo";
    if (a.umbral === "" || a.umbral == null || !Number.isFinite(Number(a.umbral))) e.umbral = "numero";
    else if (a.tipo && a.tipo.indexOf("precio") === 0 && Number(a.umbral) <= 0) e.umbral = "positivo";
    return e;
  }
  /** Normaliza lo que escribe el usuario en «Agregar activo»: acepta el ticker o «TICKER · Nombre». */
  function tickerDeTexto(texto, c10) {
    const s = String(texto || "").trim().toUpperCase();
    if (!s) return null;
    const exacto = c10.find(a => a.ticker === s.split(/\s|·/)[0]);
    if (exacto) return exacto.ticker;
    const porNombre = c10.filter(a => a.nombre.toUpperCase().includes(s));
    return porNombre.length === 1 ? porNombre[0].ticker : null;
  }
  /** Últimos cierres para el minigráfico y su variación. */
  function minigrafico(c02, ticker, n) {
    const c = (c02.cierres[ticker] || []).slice(-(n || SESIONES_MINIGRAFICO));
    if (!c.length) return null;
    return { cierres: c, min: Math.min.apply(null, c), max: Math.max.apply(null, c), variacion: (c[c.length - 1] / c[0] - 1) * 100, desde: c02.fechas[c02.fechas.length - c.length], hasta: c02.fechas[c02.fechas.length - 1] };
  }

  const Watchlist = { alertaDisparada, alertasIniciales, validarAlerta, tickerDeTexto, minigrafico, TIPOS, SESIONES_MINIGRAFICO };
  if (typeof module !== "undefined" && module.exports) module.exports = Watchlist;
  if (typeof document === "undefined") return;
  global.Watchlist = Watchlist;

  /* ═════════════ Pintado (DOM) ═════════════ */
  const { $, $$ } = comun, esc = EIA.esc, t = (k, p) => EIA.t(k, p);
  let D = null, enlazado = false, anunciado = false;
  const claveAlertas = () => EIA.alertas.clave();
  const alertas = () => EIA.estado.get(claveAlertas()) || alertasIniciales(D.c11);
  const guardarAlertas = l => EIA.estado.set(claveAlertas(), l);
  const activo = tk => D.c10.find(a => a.ticker === tk);
  const condicion = a => EIA.alertas.texto(a);
  const insignia = () => `<span class="insignia-disparada"><span aria-hidden="true">⚠</span> ${esc(t("watchlist.disparada"))}</span>`;

  function svgMini(tk) {
    const m = minigrafico(D.c02, tk); if (!m) return "";
    const ancho = 180, alto = 30, paso = ancho / Math.max(1, m.cierres.length - 1), rango = m.max - m.min || 1;
    const pts = m.cierres.map((v, i) => (i * paso).toFixed(1) + "," + (alto - 2 - (alto - 4) * (v - m.min) / rango).toFixed(1)).join(" ");
    const etiqueta = t("watchlist.mini_aria", { ticker: tk, n: m.cierres.length, desde: EIA.fmt.usd(m.cierres[0]), hasta: EIA.fmt.usd(m.cierres[m.cierres.length - 1]), variacion: EIA.fmt.pct(m.variacion) });
    return `<svg class="mini" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}" role="img" aria-label="${esc(etiqueta)}"><title>${esc(etiqueta)}</title><polyline fill="none" stroke="currentColor" stroke-width="1.6" points="${pts}"/></svg>`;
  }

  function pintarAgregar() {
    $("#tickers").innerHTML = D.c10.map(a => `<option value="${esc(t("watchlist.opcion_activo", { ticker: a.ticker, nombre: a.nombre }))}"></option>`).join("");
    $("#nuevo-ticker").innerHTML = D.c10.map(a => `<option value="${esc(a.ticker)}">${esc(t("watchlist.opcion_activo", { ticker: a.ticker, nombre: a.nombre }))}</option>`).join("");
    $("#nuevo-tipo").innerHTML = TIPOS.map(k => `<option value="${k}">${esc(EIA.nombre("alerta_tipo", k))}</option>`).join("");
  }

  function pintarLista() {
    const lista = EIA.watch.lista().filter(tk => activo(tk)), al = alertas();
    $("#contador").textContent = t("watchlist.contador", { n: lista.length });
    if (!lista.length) { $("#lista").innerHTML = EIA.ui.vacio({ icono: "estrella", titulo: t("watchlist.vacia_titulo"), texto: t("watchlist.vacia"), accion: { texto: t("watchlist.vacia_accion"), href: "index.html" } }); return; }
    const disparadas = tk => al.filter(a => a.ticker === tk && alertaDisparada(a, activo(tk)));
    EIA.ui.tabla($("#lista"), {
      id: "tabla-watch", titulo: t("watchlist.tabla_caption"),
      columnas: [
        { clave: "ticker", titulo: t("watchlist.col_ticker"), tipo: "texto", ordenable: true, fmt: v => `<a href="activo.html?t=${encodeURIComponent(v)}">${esc(v)}</a>` },
        { clave: "puesto", titulo: t("watchlist.col_orden"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "ultimo", titulo: t("watchlist.col_ultimo"), tipo: "num", ordenable: true, valor: f => activo(f.ticker).ultimo, fmt: v => esc(EIA.fmt.usd(v)) },
        { clave: "var", titulo: t("watchlist.col_1d"), tipo: "num", ordenable: true, valor: f => activo(f.ticker).var_1d_pct, fmt: v => EIA.ui.variacion(v) },
        { clave: "mini", titulo: t("watchlist.col_mini", { n: SESIONES_MINIGRAFICO }), tipo: "texto", fmt: (v, f) => svgMini(f.ticker) },
        { clave: "alertas", titulo: t("watchlist.col_alertas"), tipo: "texto", valor: f => disparadas(f.ticker).length,
          fmt: (v, f) => { const a = al.filter(x => x.ticker === f.ticker && x.activa); return a.length ? a.map(x => `<span class="alerta-celda">${esc(condicion(x))}${alertaDisparada(x, activo(f.ticker)) ? " " + insignia() : ""}</span>`).join("<br>") : `<span class="mut">${esc(t("watchlist.sin_alertas"))}</span>`; } },
        { clave: "acciones", titulo: t("watchlist.col_acciones"), tipo: "texto", fmt: (v, f) => `${reordenar(f, lista.length)}<a href="regresion.html?t=${encodeURIComponent(f.ticker)}">${esc(t("watchlist.ver_regresion"))}</a> · <a href="clasificacion.html?t=${encodeURIComponent(f.ticker)}">${esc(t("watchlist.ver_clasificacion"))}</a> · <button type="button" class="quitar" data-quitar="${esc(f.ticker)}" aria-label="${esc(t("watchlist.quitar_aria", { ticker: f.ticker }))}">${esc(t("watchlist.quitar"))}</button>` }
      ],
      filas: lista.map((ticker, i) => ({ ticker, puesto: i + 1 })), claveFila: f => f.ticker, menuActivo: f => f.ticker,
      claseFila: f => (disparadas(f.ticker).length ? "fila-disparada" : "")
    });
  }

  /** Ordenar la lista (Spec W14 G.5.4): arrastrar el asa ⠿ con el puntero o, con un solo clic o con el teclado, Subir y
      Bajar (WCAG 2.5.7). El asa es solo para el puntero; los botones dicen qué activo mueven. */
  function reordenar(f, total) {
    const b = (dir, ico, des) => `<button type="button" class="ctl-ico mover" data-mover="${dir}" data-ticker-mover="${esc(f.ticker)}" aria-label="${esc(t("watchlist." + dir + "_aria", { ticker: f.ticker }))}" title="${esc(t("watchlist." + dir + "_aria", { ticker: f.ticker }))}"${des ? " disabled" : ""}><span aria-hidden="true">${ico}</span></button>`;
    return `<span class="reordenar"><span class="asa" draggable="true" data-arrastrar="${esc(f.ticker)}" title="${esc(t("watchlist.arrastrar"))}" aria-hidden="true">⠿</span>${b("subir", "↑", f.puesto === 1)}${b("bajar", "↓", f.puesto === total)}</span> `;
  }
  /** Mueve un activo a otra posición de la lista, con anuncio y «Deshacer». */
  function mover(tk, destino) {
    const antes = EIA.watch.lista(), i = antes.indexOf(tk);
    if (i < 0 || destino < 0 || destino >= antes.length || destino === i) return;
    const l = antes.slice(); l.splice(i, 1); l.splice(destino, 0, tk);
    EIA.watch.guardar(l);
    pintarLista();
    const texto = t("watchlist.movido", { ticker: tk, puesto: EIA.fmt.ent(destino + 1), total: EIA.fmt.ent(l.length) });
    EIA.ui.anunciar(texto);
    EIA.ui.deshacer(texto, () => { EIA.watch.guardar(antes); pintarLista(); });
  }

  function pintarAlertas() {
    const al = alertas();
    if (!al.length) { $("#alertas").innerHTML = `<p>${esc(t("watchlist.sin_alertas_config"))}</p>`; return; }
    // Edición en línea (Spec W14 G.4): tipo y umbral se cambian en la fila, con validación y «Deshacer». La creación y el
    // disparo se muestran en la hora local de la zona elegida; las alertas del archivo 11 dicen que son de ejemplo
    const mt = D.meta || {}, cierre = mt.fecha_corte ? EIA.instanteCierre(mt.fecha_corte) : null;
    const creada = a => a.creada ? `<time datetime="${esc(a.creada)}">${esc(EIA.fmt.fechaHora(a.creada))}</time>` : `<span class="mut">${esc(t("watchlist.creada_ejemplo"))}</span>`;
    const disparo = () => cierre ? `<br><span class="mut">${esc(t("watchlist.disparada_cierre", { fecha: EIA.fmt.fechaHora(cierre) }))}</span>` : "";
    $("#alertas").innerHTML = `<div class="tw" role="region" tabindex="0" aria-label="${esc(t("comun.tabla_region", { titulo: t("watchlist.alertas_caption") }))}"><table id="tabla-alertas"><caption>${esc(t("watchlist.alertas_caption"))}</caption>
<thead><tr><th scope="col" class="l">${esc(t("watchlist.col_ticker"))}</th><th scope="col" class="l">${esc(t("watchlist.col_tipo"))}</th><th scope="col" class="l">${esc(t("watchlist.col_umbral"))}</th><th scope="col" class="l">${esc(t("watchlist.col_estado"))}</th><th scope="col" class="l">${esc(t("watchlist.col_creada"))}</th><th scope="col" class="l">${esc(t("watchlist.col_activa"))}</th><th scope="col" class="l">${esc(t("watchlist.col_acciones"))}</th></tr></thead>
<tbody>${al.map(a => { const disp = alertaDisparada(a, activo(a.ticker)); return `<tr data-alerta="${esc(a.id)}"${disp ? ' class="fila-disparada"' : ""}>
<th scope="row" class="l">${esc(a.ticker)}</th>
<td class="l"><label class="sr" for="tipo-${esc(a.id)}">${esc(t("watchlist.tipo_aria", { condicion: condicion(a) }))}</label><select class="tipo-alerta" id="tipo-${esc(a.id)}" data-tipo="${esc(a.id)}">${TIPOS.map(k => `<option value="${k}"${k === a.tipo ? " selected" : ""}>${esc(EIA.nombre("alerta_tipo", k))}</option>`).join("")}</select></td>
<td class="l"><label class="sr" for="umbral-${esc(a.id)}">${esc(t("watchlist.umbral_aria", { condicion: condicion(a) }))}</label><input type="number" step="any" class="umbral" id="umbral-${esc(a.id)}" data-umbral="${esc(a.id)}" value="${esc(a.umbral)}" aria-describedby="umbral-${esc(a.id)}-error"><span class="err" id="umbral-${esc(a.id)}-error"></span></td>
<td class="l">${disp ? insignia() + disparo() : `<span class="mut">${esc(t(a.activa ? "watchlist.no_disparada" : "watchlist.inactiva"))}</span>`}</td>
<td class="l">${creada(a)}</td>
<td class="l"><label class="casilla"><input type="checkbox" data-activa="${esc(a.id)}"${a.activa ? " checked" : ""}> <span class="sr">${esc(t("watchlist.activa_aria", { condicion: condicion(a) }))}</span></label></td>
<td class="l"><button type="button" data-borrar="${esc(a.id)}" aria-label="${esc(t("watchlist.borrar_aria", { condicion: condicion(a) }))}">${esc(t("watchlist.borrar"))}</button></td></tr>`; }).join("")}</tbody></table></div>`;
  }

  /** Anuncio al cargar: cuántas alertas están disparadas (R-HER-02, nunca solo color). */
  function anunciarDisparadas() {
    const al = alertas().filter(a => alertaDisparada(a, activo(a.ticker)));
    const texto = al.length ? t("watchlist.anuncio_disparadas", { n: al.length, lista: al.map(condicion).join("; ") }) : t("watchlist.anuncio_ninguna");
    // Las alertas se evalúan con el último cierre: se dice cuándo fue, en la zona elegida (Spec G.4: «hora local»)
    const mt = D.meta || {}, cierre = mt.fecha_corte ? EIA.instanteCierre(mt.fecha_corte) : null;
    $("#resumen-alertas").textContent = cierre ? texto + " " + t("watchlist.segun_cierre", { fecha: EIA.fmt.fecha(mt.fecha_corte), hora_local: EIA.fmt.hora(cierre), zona: EIA.fmt.zonaNombre(EIA.zona(), cierre) }) : texto;
    if (!anunciado) { anunciado = true; EIA.ui.anunciar(texto); }
  }

  function mostrarError(campo, codigo) {
    const input = $("#" + campo), p = $("#" + campo + "-error");
    if (codigo) { input.setAttribute("aria-invalid", "true"); p.textContent = t("watchlist.error_" + codigo); }
    else { input.removeAttribute("aria-invalid"); p.textContent = ""; }
  }

  function agregar() {
    const tk = tickerDeTexto($("#agregar").value, D.c10);
    if (!tk) { mostrarError("agregar", "ticker"); $("#agregar").focus(); return; }
    mostrarError("agregar", null);
    if (EIA.watch.tiene(tk)) { EIA.ui.anunciar(t("watchlist.ya_esta", { ticker: tk })); return; }
    EIA.watch.alternar(tk);
    $("#agregar").value = "";
    pintarLista(); anunciarDisparadas();
    EIA.ui.anunciar(t("watchlist.agregado", { ticker: tk }));
  }
  function crearAlerta() {
    const nueva = { ticker: $("#nuevo-ticker").value, tipo: $("#nuevo-tipo").value, umbral: $("#nuevo-umbral").value };
    const e = validarAlerta(nueva, D.c10.map(a => a.ticker));
    mostrarError("nuevo-umbral", e.umbral || null);
    if (Object.keys(e).length) { $("#nuevo-umbral").focus(); return; }
    const al = alertas();
    const id = "u" + Date.now().toString(36);
    al.push({ id, ticker: nueva.ticker, tipo: nueva.tipo, umbral: Number(nueva.umbral), activa: true, creada: new Date().toISOString() });
    guardarAlertas(al);
    $("#nuevo-umbral").value = "";
    pintarLista(); pintarAlertas(); anunciarDisparadas();
    EIA.ui.anunciar(t("watchlist.alerta_creada", { condicion: condicion(al[al.length - 1]) }));
  }

  function enlazar() {
    if (enlazado) return;
    enlazado = true;
    const main = $("main");
    main.addEventListener("submit", e => {
      e.preventDefault();
      if (e.target.id === "form-agregar") agregar(); else if (e.target.id === "form-alerta") crearAlerta();
    });
    main.addEventListener("click", e => {
      const q = e.target.closest("button[data-quitar]"), b = e.target.closest("button[data-borrar]"), mv = e.target.closest("button[data-mover]");
      if (mv) {
        const tk = mv.dataset.tickerMover, dir = mv.dataset.mover, i = EIA.watch.lista().indexOf(tk);
        mover(tk, dir === "subir" ? i - 1 : i + 1);
        // El foco sigue al activo que se movió (o al otro botón si este quedó deshabilitado en un extremo)
        const sel = `button[data-ticker-mover="${tk}"]`, mismo = $(sel + `[data-mover="${dir}"]`);
        const foco = mismo && !mismo.disabled ? mismo : $(sel + `:not([disabled])`); if (foco) foco.focus();
        return;
      }
      if (q) {
        const tk = q.dataset.quitar, antes = EIA.watch.lista();
        EIA.watch.guardar(antes.filter(x => x !== tk));
        pintarLista(); anunciarDisparadas();
        const sig = $("button[data-quitar]") || $("#agregar"); sig.focus();
        EIA.ui.deshacer(t("watchlist.quitado", { ticker: tk }), () => {
          EIA.watch.guardar(antes); pintarLista(); anunciarDisparadas();
          const vuelta = $(`button[data-quitar="${tk}"]`); if (vuelta) vuelta.focus();
        });
      } else if (b) {
        const antes = alertas(), a = antes.find(x => x.id === b.dataset.borrar);
        if (!a) return;
        guardarAlertas(antes.filter(x => x.id !== a.id));
        pintarLista(); pintarAlertas(); anunciarDisparadas();
        const sig = $("button[data-borrar]") || $("#nuevo-ticker"); sig.focus();
        EIA.ui.deshacer(t("watchlist.alerta_borrada", { condicion: condicion(a) }), () => {
          guardarAlertas(antes); pintarLista(); pintarAlertas(); anunciarDisparadas();
          const vuelta = $(`button[data-borrar="${a.id}"]`); if (vuelta) vuelta.focus();
        });
      }
    });
    // Arrastrar y soltar con el puntero: el asa de una fila se suelta sobre otra fila de la lista
    let arrastrado = null;
    main.addEventListener("dragstart", e => {
      const a = e.target.closest && e.target.closest("[data-arrastrar]"); if (!a) return;
      arrastrado = a.dataset.arrastrar; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", arrastrado);
    });
    main.addEventListener("dragover", e => {
      const fila = arrastrado && e.target.closest && e.target.closest("#tabla-watch tbody tr"); if (!fila) return;
      e.preventDefault(); $$("#tabla-watch tr.soltar").forEach(x => x.classList.remove("soltar")); fila.classList.add("soltar");
    });
    main.addEventListener("drop", e => {
      const fila = arrastrado && e.target.closest && e.target.closest("#tabla-watch tbody tr"); if (!fila) return;
      e.preventDefault();
      const tk = arrastrado; arrastrado = null;
      mover(tk, EIA.watch.lista().indexOf(fila.dataset.clave));
    });
    main.addEventListener("dragend", () => { arrastrado = null; $$("#tabla-watch tr.soltar").forEach(x => x.classList.remove("soltar")); });
    main.addEventListener("change", e => {
      const el = e.target;
      const idAlerta = el.dataset.activa || el.dataset.umbral || el.dataset.tipo;
      if (idAlerta) {
        const al = alertas(), a = al.find(x => x.id === idAlerta);
        if (!a) return;
        const previa = Object.assign({}, a), id = el.id;
        if (el.dataset.activa) a.activa = el.checked;
        else {
          // El umbral se valida con el tipo que queda (un precio debe ser positivo; una variación puede ser negativa)
          const cambio = el.dataset.tipo ? { tipo: el.value } : { umbral: el.value };
          const err = validarAlerta(Object.assign({}, a, cambio), D.c10.map(x => x.ticker)).umbral, msg = $("#umbral-" + a.id + "-error"), campo = $("#umbral-" + a.id);
          if (err) {
            campo.setAttribute("aria-invalid", "true"); if (msg) msg.textContent = t("watchlist.error_" + err);
            EIA.ui.anunciar(t("watchlist.error_" + err), { urgente: true });
            if (el.dataset.tipo) el.value = a.tipo;
            return;
          }
          campo.removeAttribute("aria-invalid"); if (msg) msg.textContent = "";
          if (el.dataset.tipo) a.tipo = el.value; else a.umbral = Number(el.value);
        }
        guardarAlertas(al);
        pintarLista(); pintarAlertas(); anunciarDisparadas();
        const enfocar = () => { const vuelta = document.getElementById(id) || $(`[data-activa="${a.id}"]`); if (vuelta) vuelta.focus(); };
        enfocar();
        if (!el.dataset.activa) {
          EIA.ui.deshacer(t("watchlist.alerta_editada", { antes: condicion(previa), ahora: condicion(a) }), () => {
            const l = alertas(), x = l.find(y => y.id === a.id);
            if (x) { Object.assign(x, { tipo: previa.tipo, umbral: previa.umbral }); guardarAlertas(l); }
            pintarLista(); pintarAlertas(); anunciarDisparadas(); enfocar();
          });
        }
      }
    });
  }

  function pintar(datos) {
    D = datos;
    enlazar();
    pintarAgregar();
    pintarLista();
    pintarAlertas();
    anunciarDisparadas();
  }

  EIA.modulo({
    id: "watchlist",
    async cargar() {
      const [c10, c11, c02, meta] = await EIA.todos([EIA.datos(ARCHIVO_MERCADO), EIA.datos(ARCHIVO_DEMO), EIA.datos(ARCHIVO_CIERRES), EIA.meta()]);
      return { c10, c11, c02, meta };
    },
    pintar
  });
})(typeof window !== "undefined" ? window : globalThis);
