# Rendimiento percibido: medición antes y después (Spec W14)

Evidencia de la Spec W14 **G.5.3** (CLS y LCP de laboratorio de todas las páginas, antes y después, mismo equipo y red, 3 repeticiones y mediana), **G.5.2** (desborde a 360, 768 y 1366 px) y **G.7.3** (tabla de mediciones en CSV).

> **PRUEBA_TECNICA_BOT:** estas filas las genera un robot en un navegador. Son mediciones de **laboratorio**: no son datos de campo (CrUX) ni de personas, y no se mide INP, que necesita interacciones reales (G.10.2).

## Método

`tools/medir_web.mjs` replica la auditoría de versiones que hizo el docente en la guía del Lab 14 (repositorio `mbaernestocr-tech/ihc-modelos-conceptuales-lab14`, script `scripts/audit_web_real.py`):

- **LCP y CLS:** se registra un `PerformanceObserver` **antes** de cargar la página. LCP es la última entrada `largest-contentful-paint`. CLS es la suma de las entradas `layout-shift` que no siguen a una acción del usuario.
- **Espera:** 6 s tras el evento `load`.
- **Anchos:** 1366 × 768 y 390 × 844 px. En la medición de escritorio, además, se mide el desborde a 768 y 360 px cambiando el tamaño de la ventana.
- **Objetivos menores de 24 px:** la misma definición del docente. Cuenta los `a[href]`, `button`, `input` y `select` visibles de menos de 24 px de ancho o de alto. Es un conteo bruto e incluye casos que WCAG exceptúa.
- **Otros datos:** manifiesto, service workers registrados, errores JS, recursos fallidos y axe (reglas y nodos con violaciones). axe solo se corre en la primera repetición.
- **Repeticiones:** 3 por página y ancho, cada una en un contexto limpio, sin caché ni datos guardados, en Modo profesor y es-PE por defecto. El resumen usa la **mediana** de CLS, LCP y KB.
- **Equipo y red:** el mismo equipo (Windows 11) y servidor local (`python -m http.server`) para las dos versiones, con Microsoft Edge sin ventana. Chrome no está instalado; Edge usa el mismo motor.
- **Perfil `lento`:** limita la CPU ×4 y la red a 4G con 150 ms de latencia. Sirve para que los saltos que dependen de la velocidad del equipo aparezcan también en una máquina rápida.

```powershell
git worktree add ..\eia-w14-antes w14-antes
node tools/medir_web.mjs --version antes --raiz ..\eia-w14-antes
node tools/medir_web.mjs --version despues --anexar
node tools/medir_web.mjs --fuentes --paginas index --anchos 1366    # diagnóstico: qué elementos se desplazan
```

## Archivos

- [`S14_mediciones_repeticiones_PRUEBA_TECNICA_BOT.csv`](S14_mediciones_repeticiones_PRUEBA_TECNICA_BOT.csv): una fila por versión, perfil, página, ancho y repetición.
- [`S14_mediciones_antes_despues_PRUEBA_TECNICA_BOT.csv`](S14_mediciones_antes_despues_PRUEBA_TECNICA_BOT.csv): el resumen, con la mediana de las 3 repeticiones.

## Antes: commit de partida `5619db6` (etiqueta `w14-antes`)

| Ancho | CLS mediano de las 16 páginas | Páginas con CLS > 0,25 | Páginas con CLS ≤ 0,10 | Desborde |
|---|---|---|---|---|
| 1366 px | **0,684** | 16 de 16 | 0 | 0 px (también a 768 y 360) |
| 390 px | **0,764** | 16 de 16 | 0 | 0 px |

- **Coincide con la auditoría del docente:** él midió en su equipo 0,74 / 0,95, con 16 de 16 páginas por encima de 0,25.
- **Tres peores páginas:** Configuración (1,087 a 390 px), Backtesting (1,000) y Trading (1,000).
- **Objetivos menores de 24 px:** hasta 52 en el Dashboard a 390 px.
- **axe:** una regla con un nodo en Dashboard, Ayuda y Acerca de.
- **LCP:** ≤ 1,3 s en todas las páginas.

**Causas, diagnosticadas con `--fuentes` en el código:**
1. el shell (barra lateral, barra superior y cinta) se construye después de descargar `locales/index.json`, cuando la página ya se pintó;
2. durante la carga, `main.cargando` oculta todo el contenido salvo el título y lo muestra de golpe al terminar;
3. el esqueleto se inserta a los 150 ms y se quita al llegar los datos;
4. la cinta, el aviso de simulación y la franja del recorrido entran dentro del flujo, después de pintar.

## Después: T-121 (estabilidad visual)

Mismo método, equipo y red; 3 repeticiones por página y ancho, mediana.

| Perfil | Ancho | CLS mediano de las 16 páginas | Páginas con CLS ≤ 0,10 | LCP mediano | Objetivos < 24 px (máximo) | Desborde |
|---|---|---|---|---|---|---|
| local | 1366 px | **0,000** (antes 0,684) | **16 de 16** (antes 0) | 392 ms (antes 370) | **0** (antes 21) | 0 px (también a 768 y 360) |
| local | 390 px | **0,000** (antes 0,764) | **16 de 16** (antes 0) | 370 ms (antes 308) | **0** (antes 52) | 0 px |
| lento | 1366 px | **0,000** (antes 0,236) | **16 de 16** (antes 0) | 4302 ms (antes 4398) | **0** (antes 21) | 0 px |
| lento | 390 px | **0,000** (antes 0,328) | **16 de 16** (antes 0) | 4074 ms (antes 3574) | **0** (antes 52) | 0 px |

- **CLS:** 0 en las 16 páginas, en los dos anchos y en los dos perfiles, en cada una de las 3 repeticiones. Ya no hay
  «tres peores páginas» de CLS; ninguna se desplaza.
- **LCP (perfil local):** ≤ 1,3 s en todas las páginas (meta ≤ 2,5 s). Las tres más lentas son Optimizador a 1366 px
  (1288 ms), Regresión a 390 px (1252 ms) y Dashboard a 1366 px (1220 ms): las tres esperan un gráfico de ECharts.
- **LCP (perfil lento):** sigue por encima de 2,5 s en 14 y 13 páginas, igual que antes (14 y 12). Es un perfil de
  estrés (CPU ×4, 1,6 Mbps, 150 ms) que el docente no usa; el LCP lo marca el gráfico o la tabla que llegan con los
  JSON, y T-121 no cambia cuánto se descarga ni cuánto se calcula. Las tres más lentas: Dashboard a 1366 px (7964 ms),
  Optimizador a 390 px (7872 ms) y Regresión a 390 px (7864 ms).
- **Errores JS y recursos fallidos:** 0 en todas las páginas.
- **axe:** queda una regla moderada (`landmark-unique`) en Ayuda y Acerca de: la sección y la tabla desplazable que
  contiene tienen el mismo nombre. La del Dashboard desapareció. Se corrige en T-122.

**Qué se corrigió** (detalle en `tests/unit/estabilidad.test.mjs`, que protege cada causa):
1. `js/common.js` se carga al inicio del `<body>` y `montarShellTemprano()` inserta la barra lateral, la barra
   superior y la cinta antes de que el navegador analice `<main>`; los rótulos quedan vacíos hasta que llega el
   diccionario, con la misma geometría;
2. la primera carga deja el contenido **invisible en su lugar** (`html.carga-inicial` + `visibility: hidden`) en
   vez de sacarlo del flujo con `display: none`, y termina siempre (al pintar el módulo, con error o a los 10 s);
3. ya no se inserta ni se quita un esqueleto aparte: cada contenedor reserva su alto y brilla en su sitio;
4. la cinta tiene alto fijo, el aviso de simulación tiene su hueco en el HTML, `main` ocupa al menos la ventana (el
   pie empieza fuera de la vista), la barra de desplazamiento tiene su espacio reservado (`scrollbar-gutter`) y la
   franja del recorrido es un aviso flotante;
5. objetivos de 24 px: casillas y radios de 1,5 rem y enlaces de tabla que no se parten letra a letra.

## Final: la versión entregada (T-121 a T-127)

Misma medición después de todo W14 (rutas, vigilancia, Recomendaciones, aceleradores, glosario y PWA), con las
**17 páginas** de la barra lateral (se sumó Recomendaciones). Perfil local, 3 repeticiones, mediana.

| Perfil | Ancho | CLS mediano | Páginas con CLS ≤ 0,10 | LCP mediano | LCP máximo | Objetivos < 24 px (máx.) | Con manifiesto |
|---|---|---|---|---|---|---|---|
| local | 1366 px | **0,000** | **17 de 17** | 428 ms | 1940 ms | **0** | 17 de 17 |
| local | 390 px | **0,000** | **17 de 17** | 396 ms | 1528 ms | **0** | 17 de 17 |

- **CLS 0** en las 17 páginas y en cada repetición: la meta de la Spec (≤ 0,10 en las tres peores) se cumple con margen.
- **LCP ≤ 2,5 s** en todas; las más lentas esperan un gráfico de ECharts: regresion a 1366 px (1940 ms), optimizador a 1366 px (1572 ms), regresion a 390 px (1528 ms).
- **PWA detectada:** manifiesto en todas las páginas y service worker registrado (columnas `manifest` y `sw`).
- **axe:** sin violaciones; **errores JS:** 0; **desborde:** 0 a 360, 768 y 1366 px.
- El análisis completo, con figuras por página y la comparación con la auditoría del docente, está en el notebook
  ejecutado [`notebooks/S14_EquipoA_rendimiento_antes_despues.ipynb`](../../notebooks/S14_EquipoA_rendimiento_antes_despues.ipynb).
