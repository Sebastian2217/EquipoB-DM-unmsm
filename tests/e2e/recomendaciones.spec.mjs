import { test, expect, leerJSON } from './soporte.mjs';

// Spec W14 G.4 (T-124): bloque Recomendaciones. Regla declarada (2 de 3 señales), solo SUBE/BAJA, señales en conflicto
// visibles, aceptar (watchlist + Llevar a Trading con confirmación), descartar con deshacer y estado en la URL.
const c10 = await leerJSON('data/10_dashboard_mercado.json');
const listo = async page => {
  await expect(page.locator('html')).not.toHaveClass(/carga-inicial/);
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
};

test.beforeEach(({}, info) => { test.skip(info.project.name.includes('dark'), 'El comportamiento no depende del tema'); });

test('Recomendaciones: regla a la vista y tarjetas solo SUBE o BAJA, con palabra y símbolo', async ({ page }) => {
  await page.goto('/recomendaciones.html');
  await listo(page);
  await expect(page.locator('#regla')).toContainText('dos de las tres señales');
  await expect(page.locator('main > .aviso')).toContainText('No es asesoría');
  const dirs = await page.locator('.reco-dir [data-senal]').evaluateAll(n => n.map(x => [x.dataset.senal, x.textContent.trim()]));
  expect(dirs.length).toBeGreaterThan(0);
  expect(dirs.length).toBeLessThanOrEqual(c10.length);
  for (const [senal, texto] of dirs) {
    expect(['SUBE', 'BAJA']).toContain(senal);
    expect(texto).toMatch(senal === 'SUBE' ? /▲\s*SUBE/ : /▼\s*BAJA/);
  }
  await expect(page.locator('body')).not.toContainText(/NEUTRO|MANTENER|HOLD/);
});

test('Aceptar suma a la watchlist y ofrece Llevar a Trading con la orden prellenada; Deshacer lo revierte', async ({ page }) => {
  await page.goto('/recomendaciones.html');
  await listo(page);
  const tarjeta = page.locator('.reco').first(), tk = (await tarjeta.getAttribute('id')).replace('reco-', '');
  const dir = await tarjeta.locator('.reco-dir [data-senal]').getAttribute('data-senal');
  await page.evaluate(t => EIA.watch.guardar(EIA.watch.lista().filter(x => x !== t)), tk);
  await tarjeta.locator('[data-aceptar]').click();
  expect(await page.evaluate(t => EIA.watch.tiene(t), tk)).toBe(true);
  await expect(page.locator('#filtro-estado button[data-valor="aceptadas"]')).toContainText('(1)');
  // Deshacer: vuelve a pendiente y sale de la watchlist
  await page.locator('#eia-notas .nota-deshacer').getByRole('button', { name: 'Deshacer' }).click();
  expect(await page.evaluate(t => EIA.watch.tiene(t), tk)).toBe(false);
  await expect(page.locator('#filtro-estado button[data-valor="aceptadas"]')).toContainText('(0)');
  // Aceptar otra vez y llevar a Trading: la operación llega prellenada y la orden igual pide confirmación
  await page.locator(`#reco-${tk} [data-aceptar]`).click();
  await page.locator('#filtro-estado button[data-valor="aceptadas"]').click();
  await expect(page).toHaveURL(/estado=aceptadas/);
  await page.locator(`#reco-${tk} a.btn`).click();
  await listo(page);
  await expect(page).toHaveURL(new RegExp('trading\\.html\\?t=' + tk));
  await expect(page.locator(`input[name="lado"][value="${dir === 'SUBE' ? 'C' : 'V'}"]`)).toBeChecked();
  await expect(page.locator('#orden-activo')).toHaveValue(tk);
});

test('Descartar con Deshacer; el filtro queda en la URL y sobrevive a la recarga', async ({ page }) => {
  await page.goto('/recomendaciones.html');
  await listo(page);
  const tk = (await page.locator('.reco').first().getAttribute('id')).replace('reco-', '');
  await page.locator(`#reco-${tk} [data-descartar]`).click();
  await expect(page.locator(`#reco-${tk}`)).toHaveCount(0);
  await page.locator('#eia-notas .nota-deshacer').getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.locator(`#reco-${tk}`)).toHaveCount(1);
  await page.locator(`#reco-${tk} [data-descartar]`).click();
  await page.locator('#filtro-estado button[data-valor="descartadas"]').click();
  await expect(page).toHaveURL(/estado=descartadas/);
  await page.reload();
  await listo(page);
  await expect(page.locator(`#reco-${tk}`)).toBeVisible();
  await expect(page.locator(`#reco-${tk} [data-pendiente]`)).toBeVisible();
});

test('Perfil conservador: aviso «fuera de tu perfil» sin cambiar ninguna dirección; ?t= señala y valida', async ({ page }) => {
  await page.goto('/recomendaciones.html');
  await listo(page);
  const antes = await page.locator('.reco').evaluateAll(n => n.map(x => [x.id, x.querySelector('.reco-dir [data-senal]').dataset.senal]));
  await page.evaluate(() => EIA.estado.set('eia_perfil', { riesgo: { nivel: 'Conservador' } }));
  await page.reload();
  await listo(page);
  await expect(page.locator('.reco-perfil').first()).toContainText('Fuera de tu perfil');
  const despues = await page.locator('.reco').evaluateAll(n => n.map(x => [x.id, x.querySelector('.reco-dir [data-senal]').dataset.senal]));
  expect(Object.fromEntries(despues)).toEqual(Object.fromEntries(antes));
  const tk = antes[0][0].replace('reco-', '');
  await page.goto('/recomendaciones.html?t=' + tk);
  await listo(page);
  await expect(page.locator(`#reco-${tk}`)).toHaveClass(/elegida/);
  await page.goto('/recomendaciones.html?t=NOEXISTE');
  await listo(page);
  await expect(page.locator('.ruta-invalida')).toContainText('NOEXISTE');
});
