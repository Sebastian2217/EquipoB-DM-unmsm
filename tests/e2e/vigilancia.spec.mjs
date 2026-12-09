import { test, expect, leerJSON } from './soporte.mjs';
import { readFile } from 'node:fs/promises';

// Spec W14 G.4 (T-123): edición y deshacer en Vigilancia, «simulado» siempre visible en Operación y «dónde se guardan
// tus datos» con exportar e importar. Oráculo: la watchlist y las alertas iniciales salen del archivo 11 original.
const demo = await leerJSON('data/11_watchlist_alertas_portafolio_demo.json');
const listo = async page => {
  await expect(page.locator('html')).not.toHaveClass(/carga-inicial/);
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
};
const estado = (page, clave) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), clave);

test.beforeEach(({}, info) => { test.skip(info.project.name.includes('dark'), 'El comportamiento no depende del tema'); });

test('Watchlist: quitar un activo ofrece «Deshacer» y lo devuelve a su misma posición', async ({ page }) => {
  await page.goto('/watchlist.html');
  await listo(page);
  const [primero, segundo] = demo.watchlist_inicial;
  await page.getByRole('button', { name: new RegExp('^Quitar ' + segundo + ' ') }).click();
  expect(await estado(page, 'eia_watch')).not.toContain(segundo);
  const nota = page.locator('#eia-notas .nota-deshacer');
  await expect(nota).toContainText(segundo);
  await nota.getByRole('button', { name: 'Deshacer' }).click();
  expect((await estado(page, 'eia_watch')).slice(0, 2)).toEqual([primero, segundo]);
  await expect(page.getByRole('button', { name: new RegExp('^Quitar ' + segundo + ' ') })).toBeFocused();
  await expect(nota).toHaveCount(0);
});

test('Alertas: tipo y umbral se editan en la fila, con validación y «Deshacer»; borrar también se deshace', async ({ page }) => {
  await page.goto('/watchlist.html');
  await listo(page);
  const a = demo.alertas[0], fila = page.locator('#tabla-alertas tbody tr').first();
  const id = await fila.getAttribute('data-alerta');
  // Un precio no puede ser negativo: error junto al campo y nada se guarda
  await fila.locator('input.umbral').fill('-5');
  await fila.locator('input.umbral').press('Tab');
  await expect(page.locator(`#umbral-${id}`)).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator(`#umbral-${id}-error`)).not.toBeEmpty();
  // Cambio válido de tipo y su «Deshacer»
  await page.locator(`#tipo-${id}`).selectOption('var_1d_mayor_a_pct');
  expect((await estado(page, 'eia_alertas')).find(x => x.id === id).tipo).toBe('var_1d_mayor_a_pct');
  await page.locator('#eia-notas .nota-deshacer').last().getByRole('button', { name: 'Deshacer' }).click();
  expect((await estado(page, 'eia_alertas')).find(x => x.id === id).tipo).toBe(a.tipo);
  // Borrar la alerta y deshacer
  await page.locator(`button[data-borrar="${id}"]`).click();
  expect((await estado(page, 'eia_alertas')).some(x => x.id === id)).toBe(false);
  await page.locator('#eia-notas .nota-deshacer').last().getByRole('button', { name: 'Deshacer' }).click();
  expect((await estado(page, 'eia_alertas'))[0].id).toBe(id);
  // La alerta del archivo 11 dice que es de ejemplo; una nueva muestra su hora local de creación
  await expect(page.locator('#tabla-alertas tbody tr').first()).toContainText('De ejemplo');
  await page.locator('#nuevo-umbral').fill('10');
  await page.locator('#form-alerta button[type="submit"]').click();
  await expect(page.locator('#tabla-alertas tbody tr').last().locator('time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}T/);
});

test('Notificaciones: borrar una con «Deshacer», sin cerrar el panel', async ({ page }) => {
  await page.goto('/index.html');
  await listo(page);
  await page.evaluate(() => {
    EIA.notificaciones.agregar({ id: 'e2e-1', tipo: 'orden', datos: { lado: 'C', n: 2, ticker: 'NVDA', precio: 100 } });
    EIA.notificaciones.agregar({ id: 'e2e-2', tipo: 'orden', datos: { lado: 'V', n: 1, ticker: 'AAPL', precio: 200 } });
  });
  await page.locator('#btn-notif').click();
  const borrar = page.locator('[data-borrar-notif]');
  await expect(borrar).toHaveCount(2);
  await borrar.first().click();
  await expect(borrar).toHaveCount(1);
  await expect(page.locator('#panel-notif')).toBeVisible();
  await page.locator('#eia-notas .nota-deshacer').getByRole('button', { name: 'Deshacer' }).click();
  await expect(borrar).toHaveCount(2);
  expect((await page.evaluate(() => EIA.notificaciones.lista().map(n => n.id)))).toEqual(['e2e-2', 'e2e-1']);
});

test('Operación: «SIMULACIÓN» siempre visible en Trading, Historial y Leaderboard, y en la confirmación de la orden', async ({ page }) => {
  for (const p of ['trading', 'ordenes', 'leaderboard']) {
    await page.goto('/' + p + '.html');
    await listo(page);
    const franja = page.locator('.franja-sim');
    await expect(franja).toContainText('SIMULACIÓN');
    await page.mouse.wheel(0, 2000);
    await expect(franja).toBeInViewport();
  }
  await page.goto('/index.html');
  await listo(page);
  await expect(page.locator('.franja-sim')).toHaveCount(0);
  await page.goto('/trading.html');
  await listo(page);
  await page.locator('#orden-cantidad').fill('1');
  await page.locator('#form-orden button[type="submit"]').click();
  await expect(page.getByRole('dialog').locator('.insignia-sim')).toContainText('SIMULACIÓN');
});

test('Dónde se guardan tus datos: tabla, exportar, importar validado y borrar con «Deshacer»', async ({ page }) => {
  await page.goto('/perfil.html');
  await listo(page);
  const tabla = page.locator('#tabla-datos');
  await expect(tabla).toContainText('Este navegador (localStorage)');
  // Exportar: descarga un JSON generado en el navegador con las claves eia_
  const [descarga] = await Promise.all([page.waitForEvent('download'), page.locator('[data-datos="exportar"]').click()]);
  const archivo = JSON.parse(await readFile(await descarga.path(), 'utf8'));
  expect(archivo.formato).toBe('eia-datos-locales');
  expect(Object.keys(archivo.datos).every(k => k.startsWith('eia_'))).toBe(true);
  // Importar un archivo que no es del sitio: error y nada cambia
  await page.locator('#datos-archivo').setInputFiles({ name: 'malo.json', mimeType: 'application/json', buffer: Buffer.from('{"hola": 1}') });
  await expect(page.locator('#datos-estado')).toHaveText(/no es una exportación/);
  // Borrar un concepto y deshacer
  await page.evaluate(() => EIA.watch.guardar(['NVDA']));
  await page.reload();
  await listo(page);
  await page.locator('[data-borrar-grupo="watchlist"]').click();
  expect(await estado(page, 'eia_watch')).toBeNull();
  await page.locator('#eia-notas .nota-deshacer').getByRole('button', { name: 'Deshacer' }).click();
  expect(await estado(page, 'eia_watch')).toEqual(['NVDA']);
  // Importar la exportación: confirma y recarga con los datos
  await page.evaluate(() => EIA.watch.guardar(['AAPL']));
  archivo.datos.eia_watch = ['MSFT'];
  await page.locator('#datos-archivo').setInputFiles({ name: 'datos.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(archivo)) });
  await page.getByRole('dialog').getByRole('button', { name: 'Importar' }).click();
  await page.waitForEvent('load');
  await listo(page);
  expect(await estado(page, 'eia_watch')).toEqual(['MSFT']);
});
