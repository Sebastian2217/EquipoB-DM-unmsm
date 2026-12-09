// tools/capturas_w14.mjs — capturas ANTES y DESPUÉS de la versión final (Spec W14 G.7.2: «capturas antes/después»).
// «Antes» es el commit de partida 5619db6 (etiqueta w14-antes); «después», este directorio de trabajo. Cada versión se
// sirve con python -m http.server y se fotografía con Playwright (Edge): perfil limpio, «reducir movimiento», tema claro,
// es-PE y hora fija (viernes 20-nov-2026, 10:30 en Nueva York), para que las capturas se puedan repetir.
// Salida: docs/capturas/w14/antes/<nombre>.png y docs/capturas/w14/despues/<nombre>.png.
// Uso: node tools/capturas_w14.mjs --antes <carpeta con w14-antes> [nombre…]
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync, existsSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(REPO, "tests", "package.json"));
const { chromium } = require("@playwright/test");
const SALIDA = join(REPO, "docs", "capturas", "w14");
const HORA = new Date("2026-11-20T15:30:00Z");
const args = process.argv.slice(2), iAntes = args.indexOf("--antes");
const DIR_ANTES = iAntes >= 0 ? resolve(args[iAntes + 1]) : null;
const pedidas = args.filter((a, i) => !a.startsWith("--") && i !== iAntes + 1);
const esperar = ms => new Promise(r => setTimeout(r, ms));
async function listo(p) {
  await p.waitForFunction(() => !document.documentElement.classList.contains("carga-inicial") && !document.querySelector("main[aria-busy=true]"), null, { timeout: 20000 }).catch(() => {});
  await esperar(1200);
}

/** [nombre, versiones, ruta, ancho, alto, acción opcional, página completa] */
const CAPTURAS = [
  ["dashboard-1366", ["antes", "despues"], "index.html", 1366, 768],
  ["dashboard-390", ["antes", "despues"], "index.html", 390, 844],
  ["regresion-menu-1366", ["antes", "despues"], "regresion.html", 1366, 768],
  ["trading-1366", ["antes", "despues"], "trading.html", 1366, 768],
  ["recomendaciones-1366", ["despues"], "recomendaciones.html", 1366, 900],
  ["recomendaciones-390", ["despues"], "recomendaciones.html", 390, 844, async p => { await p.locator(".reco").first().scrollIntoViewIfNeeded(); await esperar(300); }],
  ["watchlist-edicion-1366", ["despues"], "watchlist.html", 1366, 900, async p => {
    await p.locator("#tabla-alertas").scrollIntoViewIfNeeded();
    await p.locator("button[data-quitar]").nth(1).click(); await esperar(400);
  }],
  ["activo-ruta-invalida-1366", ["despues"], "activo.html?t=NOEXISTE", 1366, 768],
  ["menu-contextual-1366", ["despues"], "index.html", 1366, 900, async p => {
    const b = p.locator("#tabla-universo button.menu-mas").first(); await b.scrollIntoViewIfNeeded(); await b.click(); await esperar(300);
  }],
  ["atajos-1366", ["despues"], "index.html", 1366, 900, async p => { await p.locator("h1").click(); await p.keyboard.press("Shift+Slash"); await esperar(400); }],
  ["datos-locales-1366", ["despues"], "perfil.html", 1366, 900, async p => { await p.locator("#donde-datos").scrollIntoViewIfNeeded(); await esperar(300); }],
  ["no-encontrada-390", ["despues"], "404.html", 390, 844],
  ["rtl-ar-390", ["despues"], "recomendaciones.html?lang=ar-EG", 390, 844]
];

function servir(dir, puerto) {
  const s = spawn("python", ["-m", "http.server", String(puerto), "--bind", "127.0.0.1"], { cwd: dir, stdio: "ignore" });
  return new Promise(r => setTimeout(() => r(s), 1500));
}
const canal = existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe") ? "chrome" : "msedge";
const navegador = await chromium.launch({ channel: canal });
const servidores = [];
try {
  const raices = { despues: [REPO, 8791] };
  if (DIR_ANTES) raices.antes = [DIR_ANTES, 8792];
  for (const [v, [dir, puerto]] of Object.entries(raices)) { servidores.push(await servir(dir, puerto)); mkdirSync(join(SALIDA, v), { recursive: true }); }
  for (const [nombre, versiones, ruta, ancho, alto, accion] of CAPTURAS) {
    if (pedidas.length && !pedidas.includes(nombre)) continue;
    for (const v of versiones) {
      if (!raices[v]) continue;
      const ctx = await navegador.newContext({ viewport: { width: ancho, height: alto }, locale: "es-PE", timezoneId: "America/Lima",
        colorScheme: "light", reducedMotion: "reduce", serviceWorkers: "block" });
      await ctx.addInitScript(`{ const T = ${HORA.getTime()}; const D = Date; globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } }; }`);
      const p = await ctx.newPage();
      const sep = ruta.includes("?") ? "&" : "?";
      await p.goto(`http://127.0.0.1:${raices[v][1]}/${ruta}${ruta.includes("lang=") ? "" : sep + "lang=es-PE"}`);
      await listo(p);
      if (accion) await accion(p);
      await p.screenshot({ path: join(SALIDA, v, nombre + ".png") });
      await ctx.close();
      console.log(v, nombre);
    }
  }
} finally {
  servidores.forEach(s => s.kill());
  await navegador.close();
}
