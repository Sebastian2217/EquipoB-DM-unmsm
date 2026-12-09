# Matriz de los tres modelos de Norman (Spec W14 G.5.1)

Para cinco conceptos centrales se comparan:

- el **modelo de diseño**: lo que el equipo quiso que el concepto fuera;
- la **imagen del sistema**: cómo lo muestra la interfaz, con evidencia verificable (página, elemento y prueba automática);
- el **modelo mental**: lo que entienden las personas usuarias.

> **Modelo mental: sin evidencia.** El Equipo B **no hizo pruebas con personas** en la Semana 14 (decisión de Josué del
> 29-nov-2026, D-27; ver [`docs/pruebas-personas.md`](../pruebas-personas.md)). La Spec exige al menos tres personas reales
> con consentimiento para llenar esa columna. Por eso se declara «sin evidencia» y no se inventa: lo que figura en ella
> son **riesgos a comprobar**, no hallazgos.

| Concepto | Modelo de diseño | Imagen del sistema (evidencia) | Modelo mental | Riesgo a comprobar y cómo lo mitiga la interfaz |
|---|---|---|---|---|
| **Activo** | Un instrumento del universo de 26 (acción, ETF o índice), identificado por su ticker, con precio, variación y riesgo calculados de los JSON. | Dashboard (tabla del universo, columna «Activo»), Detalle de activo (`activo.html?t=NVDA`), Comparador, buscador (tecla B) y menú contextual «⋯». Pruebas: `tests/e2e/web.spec.mjs`, `tests/unit/mercado.test.mjs`. | **Sin evidencia** (no hubo pruebas con personas). | Que se confunda «activo» con «acción» (no todos son acciones) o que el ticker no diga nada. Mitigación: el nombre del activo acompaña siempre al ticker y el glosario fija «Activo». |
| **Predicción SUBE/BAJA** | Para cada activo, 18 modelos (11 ML y 7 DL) dicen SUBE o BAJA a 30 sesiones; el consenso es la mayoría, con su probabilidad media y su confianza. Nunca hay una tercera salida. | Clasificación: mapa de calor con ▲/▼ y la palabra, consenso con votos y probabilidad, matriz de confusión, ficha del modelo (Amershi G1, G2, G11). Pruebas: `tests/unit/clasificacion.test.mjs`, `tests/e2e/lectura.spec.mjs`. | **Sin evidencia**. | Leerla como certeza o como consejo de compra. Mitigación: la ficha dice qué tan bien acierta (exactitud frente a «siempre SUBE»), el aviso dice «no es asesoría» y la probabilidad se muestra siempre. |
| **Alerta** | Una condición sobre un activo (precio sobre o bajo un umbral, variación diaria mayor o menor) que se evalúa con el último cierre y avisa una sola vez por corte. | Watchlist: tabla de alertas editable en la fila (tipo y umbral, con validación), «Creada» con hora local, «disparada según el cierre del…», campana de notificaciones con borrar y deshacer. Pruebas: `tests/e2e/vigilancia.spec.mjs`, `tests/unit/vigilancia.test.mjs`. | **Sin evidencia**. | Esperar avisos en tiempo real (los datos son de cierre). Mitigación: se dice «según el cierre del {fecha}» en la zona horaria elegida y la cinta muestra si el mercado está cerrado. |
| **Orden simulada** | Una compra o venta a mercado al último precio, sin dinero real, que cambia la cartera simulada y queda en el historial, siempre con confirmación. | Trading: formulario con validación en línea, vista previa, diálogo de confirmación con la insignia «◆ SIMULACIÓN», franja «SIMULACIÓN» en la cabecera de Trading, Historial y Leaderboard. Pruebas: `tests/e2e/vigilancia.spec.mjs` (franja y confirmación), `tests/unit/operacion.test.mjs`. | **Sin evidencia**. | Creer que la orden es real o que se envía a un bróker. Mitigación: «simulado» siempre visible (palabra + símbolo) y aviso de que todo se guarda solo en este navegador. |
| **Recomendación** | Una sugerencia educativa por activo: la dirección que sostienen 2 de 3 señales (consenso, mediana de la regresión frente al precio, tendencia del mes), con fuerza, señales en contra y aviso por perfil; la persona la acepta o la descarta. | Recomendaciones: regla con sus cifras en pantalla, tarjeta con ▲ SUBE / ▼ BAJA, fuerza, señales a favor y en contra, banda p10–p90, aviso «fuera de tu perfil», aceptar (watchlist y «Llevar a Trading») o descartar con deshacer. Pruebas: `tests/unit/recomendaciones.test.mjs`, `tests/e2e/recomendaciones.spec.mjs`. | **Sin evidencia**. | Tomarla como asesoría o creer que el perfil cambia la dirección. Mitigación: aviso «educativo, no es asesoría», la regla visible y el perfil declarado como «solo advierte». |

## Brechas declaradas

- **Modelo mental:** sin evidencia en los cinco conceptos. Para cerrar la brecha haría falta una prueba con al menos tres
  personas, con consentimiento, que explique con sus palabras qué es cada concepto (protocolo sugerido en
  `docs/pruebas-personas.md`).
- **Traducciones:** las revisiones por hablantes nativos siguen pendientes (Spec W13 G.10.4); qu-PE es un borrador.
