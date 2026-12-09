import { test, expect, leerJSON } from './soporte.mjs';

// Spec W14 G.5.4 (T-125): aceleradores de escritorio sin excluir. Atajos de una tecla que no secuestran los del
// navegador y se pueden apagar; menú contextual con alternativa visible; ordenar la watchlist con un solo puntero.
const demo = await leerJSON('data/11_watchlist_alertas_portafolio_demo.json');
const listo = async page => {
  await expect(page.locator('html')).not.toHaveClass(/carga-inicial/);
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
};

test.beforeEach(({}, info) => { test.skip(info.project.name.includes('dark'), 'El comportamiento no depende del tema'); });

test('Atajos de una tecla: B, ? y G + letra; Ctrl+K ya no se intercepta y escribir en un campo no los dispara', async ({ page }) => {
  await page.goto('/index.html');
  await listo(page);
  // Ctrl+K pertenece al navegador: el sitio no abre nada
  await page.locator('h1').click();
  await page.keyboard.press('Control+k');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  // B abre el buscador
  await page.keyboard.press('b');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  // Escribir «b» en el buscador no reabre nada ni se pierde
  await page.keyboard.type('bvn');
  await expect(page.locator('dialog[open] input')).toHaveValue('bvn');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  // ? muestra la lista de atajos
  await page.locator('h1').click();
  await page.keyboard.press('Shift+Slash');
  await expect(page.getByRole('dialog')).toContainText('G → D');
  await page.keyboard.press('Escape');
  // G y luego W va a la Watchlist
  await page.locator('h1').click();
  await page.keyboard.press('g');
  await page.keyboard.press('w');
  await expect(page).toHaveURL(/watchlist\.html/);
});

test('Z deshace la última acción y los atajos se apagan en Configuración (WCAG 2.1.4)', async ({ page }) => {
  await page.goto('/watchlist.html');
  await listo(page);
  const tk = demo.watchlist_inicial[1];
  await page.getByRole('button', { name: new RegExp('^Quitar ' + tk + ' ') }).click();
  await page.locator('h1').click();
  await page.keyboard.press('z');
  expect(await page.evaluate(() => EIA.watch.lista())).toContain(tk);
  // Apagar los atajos: B ya no abre el buscador
  await page.goto('/configuracion.html');
  await listo(page);
  await page.locator('#atajos').uncheck();
  expect(await page.evaluate(() => localStorage.getItem('eia_atajos'))).toBe('"off"');
  await page.locator('h1').click();
  await page.keyboard.press('b');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('#btn-buscar kbd')).toHaveCount(0);
  await page.locator('#atajos').check();
  await page.locator('h1').click();
  await page.keyboard.press('b');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
});

test('Menú contextual de un activo: botón «⋯», teclado (flechas, Esc) y Shift+F10 en la fila', async ({ page }) => {
  await page.goto('/index.html');
  await listo(page);
  const mas = page.locator('#tabla-universo button.menu-mas').first();
  const tk = await mas.getAttribute('data-menu-activo');
  await mas.click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem').nth(1)).toBeFocused();
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem').last()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(mas).toBeFocused();
  // Shift+F10 sobre la fila abre el mismo menú; «Ver el detalle» lleva al activo
  await page.keyboard.press('Shift+F10');
  await expect(page.getByRole('menu')).toBeVisible();
  await page.getByRole('menuitem', { name: new RegExp(tk) }).first().click();
  await expect(page).toHaveURL(new RegExp('activo\\.html\\?t=' + tk));
});

test('Watchlist: Subir y Bajar con un clic (y anuncio), y arrastrar el asa para ordenar', async ({ page }) => {
  await page.goto('/watchlist.html');
  await listo(page);
  const [a, b] = demo.watchlist_inicial;
  await expect(page.locator(`button[data-ticker-mover="${a}"][data-mover="subir"]`)).toBeDisabled();
  await page.locator(`button[data-ticker-mover="${b}"][data-mover="subir"]`).click();
  expect((await page.evaluate(() => EIA.watch.lista())).slice(0, 2)).toEqual([b, a]);
  await expect(page.locator('#eia-notas .nota-deshacer').last()).toContainText(b);
  await page.locator(`button[data-ticker-mover="${b}"][data-mover="bajar"]`).click();
  expect((await page.evaluate(() => EIA.watch.lista())).slice(0, 2)).toEqual([a, b]);
  // Arrastrar: el asa del segundo se suelta sobre la fila del primero
  await page.locator(`[data-arrastrar="${b}"]`).dragTo(page.locator(`#tabla-watch tr[data-clave="${a}"]`));
  expect((await page.evaluate(() => EIA.watch.lista())).slice(0, 2)).toEqual([b, a]);
});
