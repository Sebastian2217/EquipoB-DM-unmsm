import { test, expect, leerJSON } from './soporte.mjs';
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Spec W14 G.5.2 y prompt P04: «una web que se comporta como web». Ocho casos por módulo con estado en la URL:
// Atrás, Adelante, recarga, marcador, enlace compartido, ruta inválida, filtro e idioma. Regla probada: cambiar de
// recurso crea historial (pushState); refinar la vista lo reemplaza (replaceState). Oráculo: los tickers y niveles se
// leen de los JSON originales de data/, no del módulo probado. El resultado de cada caso va a
// tests/test-results/rutas_probadas.csv (se copia a docs/rendimiento/ al cerrar el bloque).

const mercado = await leerJSON('data/10_dashboard_mercado.json');
const niveles = (await leerJSON('data/08_portafolios_3_niveles_riesgo.json')).niveles.map(n => n.nivel);
const carteras = Object.keys((await leerJSON('data/09_backtesting_portafolios.json')).carteras);
const tickers = mercado.map(a => a.ticker);
const [A, B, C] = [tickers[0], tickers[4], tickers[2]];
const resultados = [];

// Solo en claro: el tema no cambia el comportamiento de la URL y así la suite no se cuadruplica
test.beforeEach(({}, info) => { test.skip(info.project.name.includes('dark'), 'El comportamiento de la URL no depende del tema'); });

/** Espera a que el módulo termine de pintar (sin carga inicial ni aria-busy). */
async function listo(page) {
  await expect(page.locator('html')).not.toHaveClass(/carga-inicial/);
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
}
const param = (page, nombre) => new URL(page.url()).searchParams.get(nombre);
const largoHistorial = page => page.evaluate(() => history.length);
function anotar(info, modulo, caso, ruta) {
  resultados.push({ proyecto: info.project.name, modulo, caso, ruta: ruta.replace(/^https?:\/\/[^/]+/, ''), resultado: 'ok' });
}

test.afterAll(async ({}, info) => {
  if (!resultados.length) return;
  const dir = fileURLToPath(new URL('../test-results/', import.meta.url));
  await mkdir(dir, { recursive: true });
  const filas = resultados.map(r => [r.proyecto, r.modulo, r.caso, '"' + r.ruta.replace(/"/g, '""') + '"', r.resultado, 'PRUEBA_TECNICA_BOT'].join(','));
  await writeFile(dir + 'rutas_probadas_' + info.project.name + '.csv', 'proyecto,modulo,caso,ruta,resultado,etiqueta\n' + filas.join('\n') + '\n', 'utf8');
});

test('Dashboard: los ocho casos del P04 con ?t= (recurso) y ?rango= (refinamiento)', async ({ page }, info) => {
  await page.goto('/index.html');
  await listo(page);
  // La URL se asienta con el activo visible desde la primera pintura (sin crear historial)
  expect(param(page, 't')).toBeTruthy();
  await page.selectOption('#activo', A);
  await expect.poll(() => param(page, 't')).toBe(A);
  await expect(page).toHaveTitle(new RegExp('^' + A + ' · Dashboard'));
  await page.selectOption('#activo', B);
  await expect.poll(() => param(page, 't')).toBe(B);
  const largo = await largoHistorial(page);
  // Filtro: refina la vista sin crear historial
  await page.locator('#rango button[data-valor="3m"]').click();
  await expect.poll(() => param(page, 'rango')).toBe('3m');
  expect(await largoHistorial(page)).toBe(largo);
  anotar(info, 'dashboard', 'filtro', page.url());
  // Atrás: vuelve al activo anterior, el foco va al h1 y el título cambia
  await page.goBack();
  await expect.poll(() => param(page, 't')).toBe(A);
  await expect(page.locator('#activo')).toHaveValue(A);
  await expect(page).toHaveTitle(new RegExp('^' + A + ' · '));
  await expect(page.locator('h1')).toBeFocused();
  anotar(info, 'dashboard', 'atras', page.url());
  // Adelante: vuelve con el filtro que tenía esa entrada
  await page.goForward();
  await expect.poll(() => param(page, 't')).toBe(B);
  await expect(page.locator('#activo')).toHaveValue(B);
  await expect(page.locator('#rango button[data-valor="3m"]')).toHaveAttribute('aria-pressed', 'true');
  anotar(info, 'dashboard', 'adelante', page.url());
  // Recarga: el mismo estado
  await page.reload();
  await listo(page);
  await expect(page.locator('#activo')).toHaveValue(B);
  await expect(page.locator('#rango button[data-valor="3m"]')).toHaveAttribute('aria-pressed', 'true');
  anotar(info, 'dashboard', 'recarga', page.url());
  // Marcador y enlace compartido: un navegador sin nada guardado (se vacía localStorage) abre la misma vista
  const enlace = page.url();
  await page.evaluate(() => localStorage.clear());
  await page.goto('about:blank');
  await page.goto(enlace);
  await listo(page);
  await expect(page.locator('#activo')).toHaveValue(B);
  await expect(page.locator('#rango button[data-valor="3m"]')).toHaveAttribute('aria-pressed', 'true');
  anotar(info, 'dashboard', 'marcador', enlace);
  anotar(info, 'dashboard', 'enlace_compartido', enlace);
  // Idioma: cambia el texto, no la vista
  await page.selectOption('#ctl-idioma', 'en-US');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
  await expect.poll(() => param(page, 't')).toBe(B);
  expect(param(page, 'rango')).toBe('3m');
  await expect(page).toHaveTitle(new RegExp('^' + B + ' · '));
  anotar(info, 'dashboard', 'idioma', page.url());
  await page.selectOption('#ctl-idioma', 'es-PE');
  // Ruta inválida: aviso con salida (Dashboard y buscador); la URL queda con un activo que existe
  await page.goto('/index.html?t=NOEXISTE');
  await listo(page);
  const aviso = page.locator('.ruta-invalida');
  await expect(aviso).toBeVisible();
  await expect(aviso).toContainText('NOEXISTE');
  await expect(aviso.getByRole('link')).toHaveAttribute('href', 'index.html');
  await aviso.locator('button[data-abrir-buscador]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(tickers).toContain(param(page, 't'));
  anotar(info, 'dashboard', 'ruta_invalida', '/index.html?t=NOEXISTE');
});

test('Detalle de activo: ?t= crea historial y ?rango= se conserva al recargar', async ({ page }, info) => {
  await page.goto('/activo.html?t=' + A);
  await listo(page);
  await expect(page).toHaveTitle(new RegExp('^' + A + ' · Detalle de activo'));
  await page.selectOption('#sel-activo', C);
  await expect.poll(() => param(page, 't')).toBe(C);
  await page.locator('#rango button[data-valor="max"]').click();
  await expect.poll(() => param(page, 'rango')).toBe('max');
  anotar(info, 'activo', 'filtro', page.url());
  await page.reload();
  await listo(page);
  await expect(page.locator('#sel-activo')).toHaveValue(C);
  await expect(page.locator('#rango button[data-valor="max"]')).toHaveAttribute('aria-pressed', 'true');
  anotar(info, 'activo', 'recarga', page.url());
  await page.goBack();
  await expect.poll(() => param(page, 't')).toBe(A);
  await expect(page.locator('#sel-activo')).toHaveValue(A);
  await expect(page.locator('h1')).toBeFocused();
  anotar(info, 'activo', 'atras', page.url());
  await page.goto('/activo.html?t=zzz');
  await listo(page);
  await expect(page.locator('.ruta-invalida')).toContainText('zzz');
  anotar(info, 'activo', 'ruta_invalida', '/activo.html?t=zzz');
});

test('Comparador: agregar o quitar un activo crea historial; el periodo lo reemplaza', async ({ page }, info) => {
  await page.goto('/comparador.html?activos=' + A + ',' + B);
  await listo(page);
  expect(param(page, 'activos')).toBe(A + ',' + B);
  await page.selectOption('#agregar-activo', C);
  await page.locator('#btn-agregar').click();
  await expect.poll(() => param(page, 'activos')).toBe([A, B, C].join(','));
  const largo = await largoHistorial(page);
  await page.locator('#periodo button[data-valor="3m"]').click();
  await expect.poll(() => param(page, 'periodo')).toBe('3m');
  expect(await largoHistorial(page)).toBe(largo);
  anotar(info, 'comparador', 'filtro', page.url());
  await page.goBack();
  await expect.poll(() => param(page, 'activos')).toBe(A + ',' + B);
  await expect(page.locator('#seleccion li')).toHaveCount(2);
  anotar(info, 'comparador', 'atras', page.url());
  await page.goForward();
  await expect(page.locator('#seleccion li')).toHaveCount(3);
  anotar(info, 'comparador', 'adelante', page.url());
  await page.goto('/comparador.html?activos=' + A + ',FALSO');
  await listo(page);
  await expect(page.locator('.ruta-invalida')).toContainText('FALSO');
  expect(param(page, 'activos')).toBe(A);
  anotar(info, 'comparador', 'ruta_invalida', '/comparador.html?activos=' + A + ',FALSO');
});

test('Clasificación: el activo crea historial y la familia refina la vista', async ({ page }, info) => {
  // vista=matriz: en 390 px la vista por defecto es «Por activo», con el botón de cada activo dentro de un desplegable
  await page.goto('/clasificacion.html?t=' + A + '&vista=matriz');
  await listo(page);
  await page.locator('#filtro-familia button[data-valor="DL"]').click();
  await expect.poll(() => param(page, 'familia')).toBe('DL');
  await page.locator(`button[data-ticker="${B}"]`).first().click();
  await expect.poll(() => param(page, 't')).toBe(B);
  await expect(page).toHaveTitle(new RegExp('^' + B + ' · '));
  anotar(info, 'clasificacion', 'filtro', page.url());
  await page.reload();
  await listo(page);
  await expect(page.locator('#filtro-familia button[data-valor="DL"]')).toHaveAttribute('aria-pressed', 'true');
  anotar(info, 'clasificacion', 'recarga', page.url());
  await page.goBack();
  await expect.poll(() => param(page, 't')).toBe(A);
  anotar(info, 'clasificacion', 'atras', page.url());
});

test('Regresión: activo con historial y ventana como refinamiento', async ({ page }, info) => {
  await page.goto('/regresion.html?t=' + A);
  await listo(page);
  await page.locator('#ventana button[data-valor="252"]').click();
  await expect.poll(() => param(page, 'ventana')).toBe('252');
  await page.selectOption('#activo', B);
  await expect.poll(() => param(page, 't')).toBe(B);
  await page.goBack();
  await expect.poll(() => param(page, 't')).toBe(A);
  await expect(page.locator('#activo')).toHaveValue(A);
  await expect(page.locator('#ventana button[data-valor="252"]')).toHaveAttribute('aria-pressed', 'true');
  anotar(info, 'regresion', 'atras', page.url());
});

test('Historial de órdenes: los filtros viajan en la URL y sobreviven a la recarga', async ({ page }, info) => {
  await page.goto('/ordenes.html');
  await listo(page);
  await page.locator('#f-lado button[data-valor="C"]').click();
  await expect.poll(() => param(page, 'lado')).toBe('C');
  await page.reload();
  await listo(page);
  await expect(page.locator('#f-lado button[data-valor="C"]')).toHaveAttribute('aria-pressed', 'true');
  anotar(info, 'ordenes', 'recarga', page.url());
  await page.goto('/ordenes.html?activo=' + A + '&lado=V');
  await listo(page);
  await expect(page.locator('#f-activo')).toHaveValue(A);
  await expect(page.locator('#f-lado button[data-valor="V"]')).toHaveAttribute('aria-pressed', 'true');
  anotar(info, 'ordenes', 'enlace_compartido', page.url());
});

test('Portafolios: cada nivel es un recurso con historial; un nivel inexistente avisa', async ({ page }, info) => {
  await page.goto('/portafolios.html?nivel=' + niveles[0]);
  await listo(page);
  await page.locator(`button[data-elegir-nivel="${niveles[2]}"]`).click();
  await expect.poll(() => param(page, 'nivel')).toBe(niveles[2]);
  await page.goBack();
  await expect.poll(() => param(page, 'nivel')).toBe(niveles[0]);
  await expect(page.locator('h1')).toBeFocused();
  anotar(info, 'portafolios', 'atras', page.url());
  await page.goto('/portafolios.html?nivel=Temerario');
  await listo(page);
  await expect(page.locator('.ruta-invalida')).toContainText('Temerario');
  expect(niveles).toContain(param(page, 'nivel'));
  anotar(info, 'portafolios', 'ruta_invalida', '/portafolios.html?nivel=Temerario');
});

test('Backtesting: la cartera de la línea de tiempo se lee de ?nivel=', async ({ page }, info) => {
  await page.goto('/backtesting.html?nivel=' + carteras[1]);
  await listo(page);
  await expect(page.locator(`#tl-cartera button[data-valor="${carteras[1]}"]`)).toHaveAttribute('aria-pressed', 'true');
  await page.locator(`#tl-cartera button[data-valor="${carteras[2]}"]`).click();
  await expect.poll(() => param(page, 'nivel')).toBe(carteras[2]);
  anotar(info, 'backtesting', 'filtro', page.url());
});

test('Ayuda: la búsqueda queda en ?q= al recargar', async ({ page }, info) => {
  await page.goto('/ayuda.html');
  await listo(page);
  await page.locator('#ayuda-q').fill('cartera');
  await expect.poll(() => param(page, 'q')).toBe('cartera');
  await page.reload();
  await listo(page);
  await expect(page.locator('#ayuda-q')).toHaveValue('cartera');
  anotar(info, 'ayuda', 'recarga', page.url());
});

test('Copiar enlace: copia la URL de la vista con su estado', async ({ page, context }, info) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/activo.html?t=' + B + '&rango=max');
  await listo(page);
  await page.locator('[data-copiar-enlace]').click();
  await expect(page.locator('#eia-notas .nota-ok')).toBeVisible();
  const copiado = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(copiado).searchParams.get('t')).toBe(B);
  expect(new URL(copiado).searchParams.get('rango')).toBe('max');
  anotar(info, 'activo', 'copiar_enlace', copiado);
});

test('404: una ruta desconocida tiene salida y no rompe la navegación', async ({ page }, info) => {
  // El servidor de pruebas no reescribe rutas como GitHub Pages: se abre 404.html con una ruta pedida simulada
  await page.goto('/404.html?desde=/no/existe');
  await listo(page);
  await expect(page.locator('h1')).toBeFocused();
  await expect(page.locator('main').getByRole('link', { name: /Dashboard/ })).toHaveAttribute('href', 'index.html');
  await expect(page.locator('#ruta-pedida')).toContainText('404.html');
  anotar(info, 'no-encontrada', 'ruta_invalida', '/404.html');
});
