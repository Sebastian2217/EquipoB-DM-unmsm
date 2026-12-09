# Una web que se comporta como web (Spec W14 G.5.2 · prompt P04 · T-122)

El docente auditó la versión de partida (`5619db6`, etiqueta `w14-antes`) y encontró que **cambiar de activo en el
Dashboard no cambiaba la URL ni creaba historial**. Desde T-122 el estado de cada vista vive en la URL.

## La regla (una sola, en `js/common.js` → `EIA.ruta`)

| Acción de la persona | Qué pasa con la URL | Por qué |
|---|---|---|
| **Cambiar de recurso**: otro activo, otro nivel de cartera, agregar o quitar un activo del comparador | `pushState`: nueva entrada de historial | **Atrás** vuelve al recurso anterior |
| **Refinar la vista**: rango, periodo, familia, filtros, búsqueda | `replaceState`: se reemplaza la entrada actual | La URL se puede guardar o compartir, pero Atrás no se llena de pasos pequeños |
| **Atrás / Adelante** (`popstate`) | El módulo se vuelve a pintar desde la URL, sin recargar | El foco va al `<h1>` y se anuncia el título de la vista |
| Llegar desde el menú (URL sin parámetros) | Se recupera la última vista guardada (`eia_filtros`) y se escribe en la URL | «Vuelve como lo dejaste» |
| Abrir un enlace con parámetros | Lo que falta vale lo de por defecto | Un enlace compartido se ve igual en cualquier navegador |
| Recurso inexistente (`?t=XYZ`, `?nivel=Temerario`) | Aviso «No encontramos lo que pediste» con salida al Dashboard y al buscador; la URL queda con un recurso válido | Nunca se cae en silencio a otro recurso |
| Ruta desconocida (`/repo/no/existe`) | GitHub Pages sirve `404.html`, con salidas al Dashboard, al buscador y a la Ayuda | La base `<base href>` se calcula para cualquier profundidad |

Un cambio de `#fragmento` (por ejemplo «Saltar al contenido») también dispara `popstate`; el núcleo lo ignora si la
consulta no cambió.

## Mapa de rutas por módulo

| Módulo | Recurso (`pushState`) | Refinamientos (`replaceState`) | Título de la vista |
|---|---|---|---|
| Dashboard (`index.html`) | `t` | `rango` (`1m`, `3m`, `velas`, `1a`, `max`, `fechas`), `desde`, `hasta`, `grupo` | «NVDA · Dashboard · …» |
| Detalle de activo | `t` | `rango` (`velas`, `1a`, `max`) | «NVDA · Detalle de activo · …» |
| Comparador | `activos` (lista separada por comas) | `periodo` | «NVDA, AAPL y SPY · Comparador de activos · …» |
| Clasificación | `t` | `familia` (`todos`, `ML`, `DL`), `grupo`, `watch=1`, `vista` (`matriz`, `activos`), `modelo` | «NVDA · Clasificación binaria de tendencia · …» |
| Regresión | `t` | `familia`, `ventana` (sesiones), `watch=1` | «NVDA · Regresión de precios a 30 sesiones · …» |
| Historial de órdenes | — | `activo`, `lado` (`C`, `V`), `desde`, `hasta` | «NVDA · Historial de órdenes · …» si hay filtro de activo |
| Portafolios | `nivel` | — | «Moderado · Portafolios en tres niveles de riesgo · …» |
| Backtesting | — | `nivel` (cartera de la línea de tiempo) | el de la página |
| Trading | — | `t` (activo del formulario) | «NVDA · Trading simulado · …» |
| Ayuda | — | `q` (búsqueda) | el de la página |

`?modo=` y `?lang=` son parámetros de un solo uso: se aplican y se quitan. «Copiar enlace» agrega `modo=real` solo si
la vista está en Modo real (Profesor es el modo por defecto) y nunca agrega el idioma, que es de cada persona.

## «Copiar enlace»

Botón en las ocho páginas con recurso o filtros. En pantallas táctiles con Web Share abre la hoja de compartir; si no,
copia al portapapeles y avisa con una nota visible (`role="status"`). El botón está en el HTML desde la primera pintura,
así que no desplaza el contenido (Spec W14 G.5.3).

## Cómo se prueba

- **Unitarias** (`tests/unit/ruta.test.mjs`): un solo núcleo toca el historial; cada módulo lee su estado con
  `EIA.ruta`; `popstate` repinta, enfoca y anuncia; el aviso de ruta inválida tiene salida; las claves existen en los
  12 idiomas completos.
- **E2E** (`tests/e2e/web.spec.mjs`): los ocho casos del P04 (Atrás, Adelante, recarga, marcador, enlace compartido,
  ruta inválida, filtro e idioma) en el Dashboard, y los casos que aplican en Detalle, Comparador, Clasificación,
  Regresión, Órdenes, Portafolios, Backtesting, Ayuda, «Copiar enlace» y 404, a 1280 y 390 px.
- **Resultado**: `S14_rutas_probadas_PRUEBA_TECNICA_BOT.csv` (una fila por caso y ancho). Es una prueba automática,
  no una prueba con personas.
