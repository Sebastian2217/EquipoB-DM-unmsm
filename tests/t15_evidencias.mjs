import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const BASE = 'http://127.0.0.1:8000/';
const OUT = path.resolve('..', 'evidencias');
const CAP = path.join(OUT, 'capturas');
fs.mkdirSync(CAP, { recursive: true });

const paginas = [
  'noticias',
  'clustering_activos',
  'series_tiempo',
  'interpretabilidad',
  'grafo_correlacion',
  'clustering_carteras',
];

const resultados = {
  fecha: new Date().toISOString(),
  base: BASE,
  paginas: {},
  axe: [],
  teclado: {},
  grafo: {},
  serviceWorker: null,
  erroresConsola: [],
};

const navegador = await chromium.launch({ headless: true });

async function contexto(ancho, alto, tema, modo = 'real') {
  const ctx = await navegador.newContext({
    viewport: { width: ancho, height: alto },
    deviceScaleFactor: 1,
    locale: 'es-PE',
  });
  await ctx.addInitScript(({ tema, modo }) => {
    localStorage.setItem('eia_theme', JSON.stringify(tema));
    localStorage.setItem('eia_modo', JSON.stringify(modo));
  }, { tema, modo });
  return ctx;
}

async function abrir(ctx, pagina) {
  const page = await ctx.newPage();
  const errores = [];
  page.on('console', m => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  page.on('pageerror', e => errores.push('pageerror: ' + e.message));
  await page.goto(BASE + pagina + '.html', { waitUntil: 'networkidle', timeout: 45000 });
  await page.waitForFunction(() => {
    const m = document.querySelector('main');
    return m && !m.hasAttribute('aria-busy') && m.querySelector('.card');
  }, { timeout: 30000 });
  await page.waitForTimeout(1400);
  return { page, errores };
}

for (const tema of ['light', 'dark']) {
  for (const ancho of [1440, 390]) {
    const alto = ancho === 390 ? 844 : 900;
    const ctx = await contexto(ancho, alto, tema);
    for (const pagina of paginas) {
      const { page, errores } = await abrir(ctx, pagina);
      const clave = `${pagina}-${tema}-${ancho}`;
      await page.screenshot({ path: path.join(CAP, clave + '.png'), fullPage: true });
      const medida = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
        tema: document.documentElement.getAttribute('data-theme'),
        titulo: document.title,
      }));
      resultados.paginas[clave] = { ...medida, errores };
      if (errores.length) resultados.erroresConsola.push({ clave, errores });
      if (ancho === 390) {
        resultados.paginas[clave].desborde = medida.scrollWidth - medida.clientWidth;
      }
      await page.close();
    }
    await ctx.close();
  }
}

// axe en las dos combinaciones que más se usan (1440 claro y 390 oscuro)
for (const { ancho, alto, tema } of [
  { ancho: 1440, alto: 900, tema: 'light' },
  { ancho: 390, alto: 844, tema: 'dark' },
]) {
  const ctx = await contexto(ancho, alto, tema);
  for (const pagina of paginas) {
    const { page } = await abrir(ctx, pagina);
    const r = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    resultados.axe.push({
      pagina, tema, ancho,
      violations: r.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
    });
    await page.close();
  }
  await ctx.close();
}

// Idiomas: inglés y árabe (RTL) a 1440 y 390 px, sin capturas nuevas.
resultados.idiomas = [];
for (const idioma of ['en-US', 'ar-EG']) {
  for (const ancho of [1440, 390]) {
    const alto = ancho === 390 ? 844 : 900;
    const ctx = await contexto(ancho, alto, 'light');
    for (const pagina of paginas) {
      const page = await ctx.newPage();
      const errores = [];
      page.on('console', m => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
      page.on('pageerror', e => errores.push('pageerror: ' + e.message));
      await page.goto(`${BASE}${pagina}.html?lang=${idioma}`, { waitUntil: 'networkidle', timeout: 45000 });
      await page.waitForFunction(() => {
        const m = document.querySelector('main');
        return m && !m.hasAttribute('aria-busy') && m.querySelector('.card');
      }, { timeout: 30000 });
      await page.waitForTimeout(900);
      const m = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
        titulo: document.title,
      }));
      resultados.idiomas.push({
        pagina, idioma, ancho, ...m,
        desborde: m.scrollWidth - m.clientWidth,
        errores,
      });
      if (errores.length) {
        resultados.erroresConsola.push({ clave: `${pagina}-${idioma}-${ancho}`, errores });
      }
      await page.close();
    }
    await ctx.close();
  }
}

// Teclado: orden de foco y activación del selector del grafo con Enter
{
  const ctx = await contexto(1440, 900, 'light');
  const { page } = await abrir(ctx, 'noticias');
  const orden = [];
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    orden.push(await page.evaluate(() => {
      const a = document.activeElement;
      return {
        tag: a.tagName,
        texto: (a.innerText || a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
        href: a.getAttribute('href'),
      };
    }));
  }
  resultados.teclado.noticias = orden;
  resultados.serviceWorker = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'sin soporte';
    const r = await navigator.serviceWorker.ready;
    return r && r.active ? r.active.state : 'sin activo';
  });
  await page.close();

  const g = await abrir(ctx, 'grafo_correlacion');
  const boton = g.page.locator('#selector-umbral button[data-valor="0.7"]');
  await boton.focus();
  const antes = await g.page.evaluate(() => document.activeElement?.getAttribute('data-valor'));
  await g.page.keyboard.press('Enter');
  await g.page.waitForTimeout(700);
  const despues = await g.page.evaluate(() => {
    const b = document.querySelector('#selector-umbral button[data-valor="0.7"]');
    const c = document.querySelector('#grafo [_echarts_instance_]');
    let enlaces = null;
    if (c && window.echarts) {
      const inst = echarts.getInstanceByDom(c);
      enlaces = inst ? inst.getOption().series[0].links.length : null;
    }
    return {
      enfocadoAntes: document.activeElement?.getAttribute('data-valor') || null,
      pulsado: b?.getAttribute('aria-pressed'),
      enlaces,
      anuncio: document.querySelector('[aria-live]')?.textContent?.trim() || null,
    };
  });
  resultados.grafo = { antes, despues };
  await g.page.close();
  await ctx.close();
}

await navegador.close();
fs.writeFileSync(path.join(OUT, 'qa-results.json'), JSON.stringify(resultados, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({
  capturas: fs.readdirSync(CAP).length,
  desbordes: Object.entries(resultados.paginas).filter(([, v]) => v.desborde > 0).map(([k]) => k),
  axe: resultados.axe.filter(a => a.violations.length),
  errores: resultados.erroresConsola,
  idiomas: {
    comprobaciones: resultados.idiomas.length,
    conError: resultados.idiomas.filter(i => i.errores.length).length,
    conDesborde: resultados.idiomas.filter(i => i.desborde > 0).length,
    rtl: resultados.idiomas.filter(i => i.idioma === 'ar-EG' && i.dir === 'rtl').length,
  },
  sw: resultados.serviceWorker,
  grafo: resultados.grafo,
  teclado: resultados.teclado.noticias?.slice(0, 4),
}, null, 2));
