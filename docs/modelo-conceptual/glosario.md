# Glosario: un rótulo por concepto (Spec W14 G.5.1)

Cada concepto del [modelo conceptual](objetos.md) tiene **un solo rótulo**, el mismo en el menú, los títulos, los botones,
la Ayuda y los archivos de idioma. La fuente es `locales/es-PE.json`; `locales/en-US.json` lleva su equivalente.
`tests/unit/glosario.test.mjs` falla si reaparece un rótulo prohibido.

## Caso que pidió resolver el docente: «Regresión 30 días» frente a «30 sesiones»

El horizonte de la regresión son **30 sesiones de mercado** (`06.fechas_pronostico`: 30 fechas hábiles), no 30 días de
calendario. El menú decía «Regresión 30 días» y el título «Regresión de precios a 30 sesiones». Desde T-126:

| Dónde | Antes | Después |
|---|---|---|
| Menú, migas y Ayuda (`nav.regresion`) | Regresión 30 días · 30-day regression | **Regresión a 30 sesiones** · **30-session regression** |
| Matriz de confusión (`clasificacion.mc_frase`) | «De los N días en que dijo SUBE…» | «De las N **sesiones** en que dijo SUBE…» |
| pt-BR, fr-FR, de-DE, ja-JP, ar-EG, qu-PE | «30 dias», «30 jours», «30 Tage», «30 日», «٣٠ جلسة» | «30 sessões», «30 séances», «30 Handelstage», «30 取引日», «على ٣٠ جلسة», «30 sesión» |

hi-IN, ru-RU, he-IL, zh-CN y ko-KR ya decían «sesiones» o «días de mercado».

**Regla de uso:** **sesión** = un día en que el mercado opera (horizontes, rangos, velas, pruebas de los modelos);
**día** solo para el calendario (día hábil de antigüedad, variación del día, «peores días» del CVaR).

## Glosario

| Concepto | Rótulo es-PE | Rótulo en-US | No usar para este concepto | Definición |
|---|---|---|---|---|
| Activo | **Activo** | **Asset** | acción (no todos son acciones), símbolo | Instrumento del universo de 26 (acción, ETF o índice). |
| Ticker | **Ticker** | **ticker** | — | Código del activo (NVDA). Solo nombra el código; el concepto es «activo». La columna de la tabla del universo pasó de «Ticker» a «Activo». |
| Sesión | **sesión** | **session** | día (para horizontes) | Día en que el mercado opera. |
| Predicción SUBE/BAJA | **SUBE ▲ / BAJA ▼** | **UP ▲ / DOWN ▼** | neutro, mantener, hold, comprar, vender | Salida binaria de un clasificador. Nunca hay una tercera. |
| Consenso | **Consenso** | **Consensus** | veredicto | Mayoría de los 18 clasificadores, con probabilidad media y confianza. |
| Regresión | **Regresión a 30 sesiones** | **30-session regression** | pronóstico a 30 días, proyección | Mediana del ensamble y banda p10–p90 del precio a 30 sesiones. |
| Recomendación | **Recomendación** (página y bloque: **Recomendaciones**) | **Recommendation** (**Recommendations**) | señal de compra, consejo, sugerencia de inversión | Dirección que sostienen 2 de 3 señales; educativa, no es asesoría. |
| Señal | **Señal** | **Signal** | indicador | Cada una de las tres entradas de la recomendación. |
| Fuerza | **Fuerza** | **Strength** | confianza (es del consenso) | Alta, media o baja según acuerdo de señales y banda. |
| Watchlist | **Watchlist** | **Watchlist** | lista de seguimiento, favoritos | Activos que la persona sigue, en su orden. |
| Alerta | **Alerta** | **Alert** | aviso (el «aviso» es el de simulación o datos) | Condición sobre un activo que se evalúa con el último cierre. |
| Notificación | **Notificación** | **Notification** | alerta (la alerta es la regla) | Lo que aparece en la campana cuando una alerta se dispara o se ejecuta una orden. |
| Cartera | **Cartera** | **Portfolio** | — | Reparto del dinero entre activos (cada punto del Optimizador). «Cartera» es también el nombre del bloque del menú, como en la Spec (G.4). |
| Portafolio | **Portafolio** (y su nivel) | **Portfolio** | cartera {nivel} | Una de las tres carteras del frente NSGA-II por nivel de riesgo (página Portafolios). |
| Cartera simulada | **Cartera simulada** | **Simulated portfolio** | portafolio de Trading, tu portafolio | Efectivo y posiciones de Trading, en este navegador. |
| Orden simulada | **Orden** (con «SIMULACIÓN» visible) | **Order** | operación real, transacción | Compra o venta a mercado al último precio, con confirmación. |
| Perfil de riesgo | **Perfil de riesgo** (Conservador, Moderado, Agresivo) | **Risk profile** | tipo de inversor | Resultado orientativo del cuestionario de Perfil. |
| Modo de datos | **Datos: Profesor / Reales** | **Data: Course / Real** | demo, en vivo | Origen de los datos: sintéticos del curso o reales de Yahoo Finance al cierre. |
| Simulación | **SIMULACIÓN** | **SIMULATION** | demo, prueba | Insignia de Operación: nada mueve dinero real. |
| Dónde se guardan tus datos | **Este navegador (localStorage)** | **This browser (localStorage)** | la nube, tu cuenta | Lugar de todo lo que el sitio recuerda; se exporta e importa en JSON. |

## Alcance en los idiomas

- **es-PE y en-US:** glosario aplicado completo (menú, títulos, botones, ayuda, avisos y textos).
- **Los otros 10 idiomas completos:** aplicado en el menú (`nav.regresion`), la tabla del universo (`dashboard.col_ticker`)
  y la cartera simulada de Trading, Leaderboard y Perfil. En el resto de los textos siguen la traducción revisada en la
  Semana 13. La revisión por hablantes nativos está pendiente (Spec W13 G.10.4).
- **qu-PE:** borrador; solo se corrigió el rótulo del menú.
