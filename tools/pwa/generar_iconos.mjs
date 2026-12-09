// tools/pwa/generar_iconos.mjs — íconos y capturas de la PWA (Spec W14 G.5.5, T-127), generados en local desde el logo
// propio del Equipo A (el mismo SVG de la barra superior: js/common.js, LOGO). Reproducible: no se descarga nada.
//   node tools/pwa/generar_iconos.mjs            → assets/app/icono-{192,512}.png, icono-maskable-{192,512}.png,
//                                                   apple-touch-icon.png (180) y capturas ancha y angosta
// Las capturas salen del sitio servido en local (Dashboard, Modo profesor, es-PE).
import { createRequire } from "node:module";
import { mkdirSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(join(RAIZ, "tests", "package.json"));
const { chromium } = require("@playwright/test");
const DIR = join(RAIZ, "assets", "app");
mkdirSync(DIR, { recursive: true });

const AZUL = "#0b4f9c", BLANCO = "#ffffff";
// Logo: fondo azul redondeado y la línea que sube (viewBox 32). En el maskable el fondo ocupa todo y el trazo queda en la
// zona segura central (80 %), como pide la especificación de íconos adaptables.
const logo = (lado, maskable) => `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 32 32">
${maskable ? `<rect width="32" height="32" fill="${AZUL}"/><g transform="translate(6.4 6.4) scale(0.6)">` : `<rect width="32" height="32" rx="8" fill="${AZUL}"/><g>`}
<path d="M7 21.5l6-6 4 4 8-9" fill="none" stroke="${BLANCO}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M20 10.5h5v5" fill="none" stroke="${BLANCO}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;

const canal = existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe") ? "chrome" : "msedge";
const navegador = await chromium.launch({ channel: canal });
const pagina = await navegador.newPage();
for (const [nombre, lado, maskable] of [["icono-192", 192, false], ["icono-512", 512, false], ["icono-maskable-192", 192, true], ["icono-maskable-512", 512, true], ["apple-touch-icon", 180, true]]) {
  await pagina.setViewportSize({ width: lado, height: lado });
  await pagina.setContent(`<html><body style="margin:0;background:transparent">${logo(lado, maskable)}</body></html>`);
  await pagina.locator("svg").screenshot({ path: join(DIR, nombre + ".png"), omitBackground: !maskable });
  console.log("ícono", nombre, lado);
}
// Capturas para la ventana de instalación: ancha (escritorio) y angosta (móvil)
const servidor = spawn("python", ["-m", "http.server", "8790", "--bind", "127.0.0.1"], { cwd: RAIZ, stdio: "ignore" });
await new Promise(r => setTimeout(r, 1500));
try {
  for (const [nombre, ancho, alto] of [["captura-ancha", 1280, 720], ["captura-angosta", 390, 844]]) {
    const ctx = await navegador.newContext({ viewport: { width: ancho, height: alto }, locale: "es-PE", timezoneId: "America/Lima", colorScheme: "light" });
    const p = await ctx.newPage();
    await p.goto("http://127.0.0.1:8790/index.html?modo=profesor&lang=es-PE");
    await p.waitForFunction(() => !document.documentElement.classList.contains("carga-inicial"));
    await p.waitForTimeout(2500);
    await p.screenshot({ path: join(DIR, nombre + ".png") });
    await ctx.close();
    console.log("captura", nombre, ancho + "×" + alto);
  }
} finally {
  servidor.kill();
  await navegador.close();
}
