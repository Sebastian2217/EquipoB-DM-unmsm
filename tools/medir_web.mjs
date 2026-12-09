// tools/medir_web.mjs — rendimiento percibido y rasgos web por página (Spec W14 G.5.2, G.5.3 y G.7.3).
// Replica el método de la auditoría de versiones del docente (repositorio ihc-modelos-conceptuales-lab14,
// scripts/audit_web_real.py): PerformanceObserver registrado ANTES de cargar la página (LCP y CLS de laboratorio, sin
// las entradas que siguen a una acción del usuario), 6 s de espera tras «load», objetivos menores de 24 px con su misma
// definición, manifiesto, service workers, errores y axe. Mide cada página a 1366 y 390 px, TRES veces, en un contexto
// limpio cada vez, y resume con la mediana. Es una prueba técnica de laboratorio: no son datos de campo (CrUX) ni de
// personas, y no se mide INP (necesita interacciones reales). Las filas se rotulan PRUEBA_TECNICA_BOT (G.10.2).
//
// Uso:
//   node tools/medir_web.mjs --version antes   --raiz <carpeta del sitio en w14-antes>
//   node tools/medir_web.mjs --version despues [--raiz .] --anexar
//   node tools/medir_web.mjs --fuentes [--paginas index,activo] [--anchos 1366]   (diagnóstico: qué se desplaza)
// Opciones: --paginas a,b (por defecto, PAGINAS_NAV de la versión medida) · --anchos 1366,390 · --repeticiones 3
//           --perfil local|lento («lento»: CPU ×4 y red 4G con 150 ms de latencia, para que los saltos que dependen de la
//           velocidad del equipo aparezcan también en una máquina rápida; el docente midió en su equipo, sin limitar)
//           --espera 6000 · MEDIR_CANAL=chrome|msedge|chromium (por defecto, Chrome si está instalado; si no, Edge)
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import net from "node:net";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(REPO, "tests", "package.json"));
const { chromium } = require("@playwright/test");
const AXE = join(REPO, "tests", "node_modules", "axe-core", "axe.min.js");

const arg = (n, def) => { const i = process.argv.indexOf("--" + n); return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : def; };
const bandera = n => process.argv.includes("--" + n);
const FUENTES = bandera("fuentes");
const VERSION = arg("version", FUENTES ? "diagnostico" : "despues");
const RAIZ = resolve(arg("raiz", REPO));
const ANCHOS = arg("anchos", "1366,390").split(",").map(Number);
const ALTO = { 1366: 768, 390: 844 };
const REPETICIONES = Number(arg("repeticiones", FUENTES ? "1" : "3"));
const ESPERA = Number(arg("espera", "6000"));
const PERFIL = arg("perfil", "local");
const DIR = join(REPO, "docs", "rendimiento");
const CRUDO = join(DIR, "S14_mediciones_repeticiones_PRUEBA_TECNICA_BOT.csv");
const RESUMEN = join(DIR, "S14_mediciones_antes_despues_PRUEBA_TECNICA_BOT.csv");

/** Páginas de la versión medida: las de su barra lateral (o las 9 de la base si no tiene PAGINAS_NAV). */
function paginasDe(raiz) {
  const pedidas = arg("paginas", null);
  if (pedidas) return pedidas.split(",");
  const comun = require(join(raiz, "js", "common.js"));
  return (comun.PAGINAS_NAV || comun.PAGES).map(p => p[0].replace(/\.html$/, ""));
}
const canal = () => process.env.MEDIR_CANAL || (["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"].some(existsSync) ? "chrome" : "msedge");

// Igual que el docente: observadores con buffered:true antes de cualquier script de la página
const INIT = `window.__v={lcp:0,cls:0,fuentes:[]};try{new PerformanceObserver(l=>{for(const e of l.getEntries())__v.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});
new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput){__v.cls+=e.value;
 const d=n=>!n?'?':(n.nodeType!==1?(n.parentElement?d(n.parentElement):'#texto'):(n.tagName.toLowerCase()+(n.id?'#'+n.id:'')+(n.classList&&n.classList.length?'.'+[...n.classList].slice(0,2).join('.'):'')));
 __v.fuentes.push({t:Math.round(e.startTime),v:+e.value.toFixed(4),n:(e.sources||[]).map(s=>d(s.node)).slice(0,4).join(' | ')})}}).observe({type:'layout-shift',buffered:true})}catch(e){}`;
const JS = `()=>{const q=s=>[...document.querySelectorAll(s)];
 const vis=q('a[href],button,input:not([type=hidden]),select').filter(e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1});
 const nav=document.querySelector('nav [aria-current="page"]');
 const rec=performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation'));
 return {titulo:document.title.slice(0,90), h1:(document.querySelector('h1')||{}).textContent||'', navActual:nav?nav.textContent.trim().replace(/\\s+/g,' '):'',
  lang:document.documentElement.lang||'', desborde:Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth),
  obj_menor24:vis.filter(e=>{const r=e.getBoundingClientRect();return r.width<24||r.height<24}).length,
  lcp_ms:Math.round(__v.lcp), cls:+__v.cls.toFixed(3), kb:Math.round(rec.reduce((s,r)=>s+(r.transferSize||r.encodedBodySize||0),0)/1024),
  manifest:q('link[rel=manifest]').length>0, fuentes:__v.fuentes,
  pequenos:vis.filter(e=>{const r=e.getBoundingClientRect();return r.width<24||r.height<24}).slice(0,12).map(e=>{const r=e.getBoundingClientRect();
   return e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\\s+/).slice(0,2).join('.'):'')+(e.type?'['+e.type+']':'')+' '+Math.round(r.width)+'×'+Math.round(r.height)+' «'+(e.textContent||'').trim().slice(0,18)+'»'})}}`;

const puertoLibre = () => new Promise(ok => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
async function esperarServidor(url) {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(url)).ok) return; } catch (e) { /* aún no responde */ } await new Promise(r => setTimeout(r, 250)); }
  throw new Error("El servidor no respondió: " + url);
}
const mediana = l => { const s = l.filter(x => Number.isFinite(x)).sort((a, b) => a - b); if (!s.length) return ""; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const COLUMNAS = ["version", "perfil", "pagina", "ancho", "repeticion", "fecha_hora", "navegador", "titulo", "h1", "navActual", "lang", "desborde", "desborde_360", "desborde_768",
  "obj_menor24", "lcp_ms", "cls", "kb", "manifest", "sw", "errores_js", "recursos_error", "axe_reglas", "axe_nodos", "rotulo"];
const aCSV = filas => "\uFEFF" + [COLUMNAS.join(","), ...filas.map(f => COLUMNAS.map(c => { const v = f[c] == null ? "" : String(f[c]); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","))].join("\n") + "\n";
function leerCSV(ruta) {
  if (!existsSync(ruta)) return [];
  const [cab, ...lineas] = readFileSync(ruta, "utf8").replace(/^\uFEFF/, "").trim().split("\n");
  const cols = cab.split(","), partir = l => { const out = []; let cur = "", q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ",") { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out; };
  return lineas.filter(Boolean).map(l => { const v = partir(l); return Object.fromEntries(cols.map((c, i) => [c, v[i]])); });
}

const paginas = paginasDe(RAIZ);
const puerto = await puertoLibre();
const servidor = spawn("python", ["-m", "http.server", String(puerto), "--bind", "127.0.0.1", "--directory", RAIZ], { stdio: "ignore" });
const BASE = `http://127.0.0.1:${puerto}/`;
const filas = [];
const navegador = await chromium.launch({ headless: true, channel: canal() });
const nombreNav = `${canal()} ${navegador.version()}`;
try {
  await esperarServidor(BASE);
  for (const pagina of paginas) for (const ancho of ANCHOS) for (let rep = 1; rep <= REPETICIONES; rep++) {
    const ctx = await navegador.newContext({ viewport: { width: ancho, height: ALTO[ancho] || 800 }, locale: "es-PE", timezoneId: "America/Lima" });
    const page = await ctx.newPage();
    const errores = [], fallidos = [];
    page.on("pageerror", e => errores.push(e.message));
    page.on("requestfailed", r => fallidos.push(r.url()));
    page.on("response", r => { if (r.status() >= 400) fallidos.push(r.status() + " " + r.url()); });
    if (PERFIL === "lento") {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
    }
    await page.addInitScript(INIT);
    await page.goto(`${BASE}${pagina}.html`, { waitUntil: "domcontentloaded", timeout: 45000 });
    try { await page.waitForLoadState("load", { timeout: 30000 }); } catch (e) { /* se mide igual */ }
    await page.waitForTimeout(ESPERA);
    const m = await page.evaluate(`(${JS})()`); // en Node, una cadena se evalúa como expresión: hay que llamarla
    const sw = await page.evaluate("(async()=>navigator.serviceWorker?(await navigator.serviceWorker.getRegistrations()).length:0)()");
    let axe = { reglas: "", nodos: "" };
    if (!FUENTES && rep === 1 && existsSync(AXE)) {
      await page.addScriptTag({ path: AXE });
      const v = await page.evaluate(async () => (await window.axe.run(document)).violations.map(x => x.nodes.length));
      axe = { reglas: v.length, nodos: v.reduce((s, n) => s + n, 0) };
    }
    const fila = { version: VERSION, perfil: PERFIL, pagina: pagina + ".html", ancho, repeticion: rep, fecha_hora: new Date().toISOString().slice(0, 19), navegador: nombreNav,
      titulo: m.titulo, h1: m.h1.trim(), navActual: m.navActual, lang: m.lang, desborde: m.desborde, obj_menor24: m.obj_menor24, lcp_ms: m.lcp_ms, cls: m.cls, kb: m.kb,
      manifest: m.manifest, sw, errores_js: errores.length, recursos_error: fallidos.length, axe_reglas: axe.reglas, axe_nodos: axe.nodos, rotulo: "PRUEBA_TECNICA_BOT" };
    // Desborde a 360 y 768 px en la medición de escritorio (como el docente, cambiando el tamaño después de medir)
    if (ancho === 1366 && rep === 1) for (const [w, h] of [[768, 1024], [360, 740]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(800);
      fila["desborde_" + w] = await page.evaluate("Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth)");
    }
    filas.push(fila);
    console.log(`${VERSION} ${PERFIL} ${pagina} ${ancho}px #${rep} → CLS ${m.cls} · LCP ${m.lcp_ms} ms · desborde ${m.desborde} · <24px ${m.obj_menor24} · errores ${errores.length}` +
      (fila.axe_reglas !== "" ? ` · axe ${fila.axe_reglas}/${fila.axe_nodos}` : ""));
    if (FUENTES) {
      for (const f of m.fuentes.filter(x => x.v >= 0.005)) console.log(`    ${String(f.t).padStart(5)} ms  ${f.v.toFixed(4)}  ${f.n}`);
      if (m.pequenos.length) console.log("    < 24 px: " + m.pequenos.join(" · "));
    }
    await ctx.close();
  }
} finally {
  await navegador.close();
  servidor.kill();
}
if (!FUENTES) {
  mkdirSync(DIR, { recursive: true });
  const previas = bandera("anexar") ? leerCSV(CRUDO).map(f => Object.assign(f, { perfil: f.perfil || "local" })).filter(f => !(f.version === VERSION && f.perfil === PERFIL)) : [];
  const todas = previas.concat(filas);
  writeFileSync(CRUDO, aCSV(todas), "utf8");
  // Resumen: mediana de CLS, LCP y KB por versión, página y ancho; el resto, de la primera repetición
  const grupos = new Map();
  for (const f of todas) { const k = [f.version, f.perfil, f.pagina, f.ancho].join("|"); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(f); }
  const resumen = [...grupos.values()].map(g => {
    const p = g.find(f => String(f.repeticion) === "1") || g[0];
    return Object.assign({}, p, { repeticion: "mediana de " + g.length, cls: mediana(g.map(f => Number(f.cls))), lcp_ms: mediana(g.map(f => Number(f.lcp_ms))),
      kb: mediana(g.map(f => Number(f.kb))), errores_js: Math.max(...g.map(f => Number(f.errores_js) || 0)), recursos_error: Math.max(...g.map(f => Number(f.recursos_error) || 0)) });
  });
  writeFileSync(RESUMEN, aCSV(resumen), "utf8");
  const v = resumen.filter(f => f.version === VERSION && f.perfil === PERFIL);
  for (const ancho of ANCHOS) {
    const l = v.filter(f => Number(f.ancho) === ancho);
    console.log(`\n${VERSION} (${PERFIL}) · ${ancho} px: CLS mediano ${mediana(l.map(f => Number(f.cls))).toFixed?.(3) ?? ""} · páginas con CLS > 0,25: ${l.filter(f => Number(f.cls) > 0.25).length} de ${l.length} · con CLS ≤ 0,10: ${l.filter(f => Number(f.cls) <= 0.1).length}`);
  }
  console.log(`\n${filas.length} mediciones → ${CRUDO}\nResumen → ${RESUMEN}`);
}
