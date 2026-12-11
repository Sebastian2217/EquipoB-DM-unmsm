# TG15 · Sistema Web Integrado Investing AI

**Informe del trabajo grupal — 8 de diciembre de 2026**

> Este informe documenta la implementación terminada y cita la ruta del JSON que
> contiene cada cifra. Las tablas y los gráficos del sitio se generan desde esos
> archivos; aquí se transcriben los valores con su fuente para que puedan revisarse.

## Resumen

El sistema base de Investing AI se extendió con seis páginas web y ocho contratos de
datos para responder cuatro preguntas: qué calidad tiene el corpus de noticias, si el
sentimiento del texto aporta una señal útil, cómo se agrupan los activos y las
carteras por correlación, y si un modelo interpretable supera a una referencia
ingenua. El sitio funciona como aplicación estática (HTML, CSS y JavaScript puros),
lee los contratos desde `data_real/t15/` y recalcula en el navegador solo lo que el
contrato exige.

Los resultados se publican tal como salieron. La señal de texto no cambió ninguna
decisión (M3), la media móvil perdió frente a la persistencia en los 26 activos (T10)
y el clasificador de T14 no superó a «siempre sube». El hallazgo más presentable es
el de carteras (M4): el perfil Agresivo concentra 0,817 de su peso en dos grupos,
mientras el Moderado y Markowitz reparten mejor.

## 1. Problema y alcance

La línea base ya resolvía clasificación, regresión, optimización y backtesting con
datos de Yahoo Finance. El T15 añade la capa que faltaba: noticias, señal de texto,
clustering, series de tiempo, grafo de correlación e interpretabilidad. El alcance
de esta entrega es la **capa web reproducible** sobre los contratos ya calculados por
el pipeline; no se reentrenan modelos al abrir el sitio.

Requisitos que se respetaron:

- Solo HTML, CSS y JavaScript; sin compilación ni módulos ES.
- ECharts 5.5.1 por CDN fija para los gráficos.
- `data/` intacto; los artefactos nuevos viven en `data_real/t15/`.
- Ninguna cifra escrita a mano: se lee del JSON o se deriva y se declara.
- Clasificación solo SUBE o BAJA, con palabra y símbolo además del color.
- Textos visibles con i18n en los 12 idiomas completos; `qu-PE` no se toca.
- Teclado, foco visible, tabla o resumen textual por gráfico y sin desborde a 390 px.

## 2. Datos y método

### 2.1 Universo y contratos

Universo fijo de **26 activos** de `data_real/01_universo_tickers.json`. Los ocho
contratos del T15 se documentan en `docs/CONTRATO_DATOS_T15.md`:

| Archivo | Modelo | Página |
|---|---|---|
| `11_noticias_calidad.json` | M1 · calidad del corpus | `noticias.html` |
| `12_senal_texto.json` | M2 · sentimiento y señal | `noticias.html` |
| `13_clustering_carteras.json` | M4 · clustering de carteras | `clustering_carteras.html` |
| `14_clustering_activos.json` | T9 · clustering de activos | `clustering_activos.html` |
| `15_series_tiempo.json` | T10 · series de tiempo | `series_tiempo.html` |
| `16_grafo_correlacion.json` | T11 · grafo de correlación | `grafo_correlacion.html` |
| `17_interpretabilidad.json` | T14 · interpretabilidad | `interpretabilidad.html` |
| `18_regla_cuatro_senales.json` | M3 · regla de cuatro señales | `noticias.html` |

Todos los contratos llevan `fecha` o `fecha_corte` igual a **2026-12-08** y declaran
su método. Los precios provienen de Yahoo Finance mediante `yfinance`; el detalle
está en `data_real/meta.json`, que también conserva el SHA-256 de
`cierres_historicos.json`. El universo es fijo y no se amplía con activos que
aparecieron después del corte.

El portafolio del Equipo B es ese universo de 26 activos de la línea base: el
equipo no definió una canasta propia en los trabajos previos, de modo que M1–M4 y
T9–T14 se ejecutan sobre los mismos activos y así lo declaran los contratos.

### 2.2 Reglas de cálculo

- Distancia entre activos: `1 − r`, enlace promedio, corte 0,5.
- Grupos: unión de fusiones con altura ≤ corte.
- `ENC = 1 / Σ(w_grupo²)`; peso de los 2 mayores; `DR = Σ(w_i σ_i) / σ_cartera`.
- La página de carteras recalcula esos valores desde
  `data_real/04_matriz_correlacion_covarianza.json` y compara con el contrato con
  tolerancia `1e-6`. Si no coincide, muestra el valor del navegador y avisa.
- El grafo reconstruye sus aristas desde la misma matriz para cualquier umbral, no
  solo para el 0,5 del contrato.
- Semilla 2026 en las permutaciones y referencias aleatorias.

![Pipeline de datos del T15](figuras/pipeline.png)

**Figura 1.** M1 → M2 → T9/T10/T11/T14 → M4 → M3 y la verificación de contratos.

### 2.3 Arquitectura de la capa web

Las páginas comparten `js/common.js` (objeto `EIA`), una sola hoja `css/styles.css`,
los diccionarios de `locales/` y el service worker `sw.js`. Cada módulo declara
`id`, `fuente: "t15"` y las funciones `cargar`/`pintar`; la vista se calcula con
funciones puras que las pruebas de Node pueden importar sin DOM. No hay módulos ES
ni compilación: los scripts se cargan en orden y se comunican por `window.EIA`.

Las seis entradas nuevas se insertaron en los bloques existentes de `NAVEGACION`
sin cambiar el orden de los bloques ni el número de páginas base (`PAGES` sigue en
9). El service worker subió a `1.5.0-t15` y precarga las páginas, los módulos y
`js/lib/t15.js`; los JSON de `data_real/t15/` no se precargan porque son datos y se
piden por red con respaldo de caché.

![Componentes del sistema](figuras/componentes.png)

**Figura 2.** Navegador, páginas y módulos del T15, `common.js`, locales, ECharts,
service worker, GitHub Pages, pipeline Python, el quinto motor de sentimiento y el
registro de validación prospectiva conectado al historial diario.

![Clases y relaciones de lectura](figuras/clases.png)

**Figura 3.** `EIA`, módulo de página, contrato JSON y las vistas Cartera,
QuintaCartera, ReporteDeClustering, ExportadorDeReporte, Señal, Grafo y Serie. Son
relaciones de lectura, no una jerarquía inventada.

### 2.4 Reproducibilidad

```powershell
cd sistema
python -m http.server 8000
node --test "tests/unit/*.test.mjs"
python py/verificar_t15.py
python -m unittest discover -s tests/datos -p "test_*.py" -v
```

El sitio se abre en `http://127.0.0.1:8000`. El service worker necesita que el
servidor entregue los `.js` con MIME de JavaScript; un servidor que devuelva
`text/plain` impide registrarlo, pero no es un fallo del sitio. Las páginas del T15
muestran un panel «sin datos» si falta un contrato y nunca inventan cifras.

## 3. M1 · Calidad del corpus de noticias

Fuente: `data_real/t15/11_noticias_calidad.json`.

| Métrica | Valor |
|---|---:|
| Documentos | 2 173 |
| Documentos únicos | 2 013 |
| Duplicados de título exacto | 153 |
| Pares casi duplicados | 220 |
| Repetición global | 7,36 % |
| Fuentes | 11 |
| Ítems de la fuente nueva | 7 |
| Activos sin noticias asignadas | 0 |
| Activos de baja confianza | 0 |

La fuente nueva es **Nasdaq Markets RSS**, consultada con `estado_http = 200` y
`robots.txt` disponible (84 líneas); se citan titulares y resúmenes con enlace, sin
copiar el cuerpo completo. La cobertura por activo va de 59 a 117 documentos
(mediana 73); el activo menos cubierto es **XLRE**. La marca de baja confianza usa
el número de documentos únicos, no la calidad editorial. La página muestra la tabla
por activo, los ejemplos de casi duplicados con su coseno y las referencias
ingenuas (corpus sin deduplicar, clase mayoritaria y regla de tres señales).

## 4. M2 · Señal de texto y motores de sentimiento

Fuente: `data_real/t15/12_senal_texto.json`.

El modelo es una regresión logística sobre TF-IDF de título y resumen. Se entrenó
con 385 mensajes y se probó con 166, con división cronológica 70/30 por fecha. La
tasa base de prueba es 0,458. El AUC de prueba es **0,534** con IC 95 %
**0,450–0,620**. Como el intervalo incluye 0,5, no se puede afirmar capacidad
predictiva. La ablación sin el nombre del activo sube a **0,597** (+0,063): el
nombre añadía ruido, no información.

| Motor | Cobertura | Exactitud balanceada | F1 macro |
|---|---:|---:|---:|
| VADER | 67,7 % | 0,659 | 0,649 |
| LM | 35,0 % | 0,656 | 0,520 |
| FinBERT | 32,5 % | 0,766 | 0,698 |
| LLM | 72,6 % | 0,697 | 0,696 |
| DistilRoBERTa financiero | 39,2 % | 0,795 | 0,740 |

El quinto motor es
`mrm8488/distilroberta-finetuned-financial-news-sentiment-analysis`; se midió con
las mismas 551 etiquetas y tardó 16,13 s (29,27 ms por documento). Su buena exactitud
balanceada convive con una cobertura baja, así que no reemplaza a los demás motores.

La validación prospectiva tiene **1 instantánea** y necesita al menos 20 días
hábiles; la página lo dice de forma explícita y no concluye nada. El encogimiento
`K = 3/10/30` no cambió ninguna señal (`n_cambian_K3 = 0`, `n_cambian_K30 = 0`).

## 5. M3 · Regla de cuatro señales

Fuente: `data_real/t15/18_regla_cuatro_senales.json`.

La regla combina clasificadores, regresión, tendencia (`var_1m_pct > 0`) y texto por
mediana (0,623). SUBE con al menos 3 votos, BAJA con 1 o menos; un empate 2-2 lo
decide la señal de clasificadores. Se probaron 2 000 permutaciones con semilla 2026.

| Métrica | Valor |
|---|---:|
| Activos | 26 |
| Recomendaciones SUBE con la regla de 3 señales | 26 |
| Recomendaciones BAJA con la regla de 3 señales | 0 |
| Recomendaciones SUBE con la regla de 4 señales | 26 |
| Recomendaciones BAJA con la regla de 4 señales | 0 |
| Cambios al añadir texto | 0 |
| p-valor de la permutación | 1,000 |
| Apoyo 2/3/4 señales (regla de 4) | 7 / 15 / 4 |

![Regla de cuatro señales](figuras/regla_senales.png)

**Figura 4.** Los cuatro votos, el empate 2-2 y la decisión final humana.

**Lectura honesta:** la cuarta señal no aportó evidencia en este corte. El texto es
informativo, no un desempate útil, y no debe presentarse como una mejora. El texto
estuvo por encima de la mediana en 13 de los 26 activos, pero eso no cambió la
dirección final de ninguno.

## 6. M4 · Clustering de carteras

Fuente: `data_real/t15/13_clustering_carteras.json`.

| Cartera | Activos | Grupos | ENC | Peso 2 mayores | DR | Vol. anual |
|---|---:|---:|---:|---:|---:|---:|
| Conservador | 15 | 7 | 5,833 | 0,419 | 2,343 | 9,21 % |
| Moderado | 13 | 8 | 5,559 | 0,493 | 1,954 | 15,53 % |
| Agresivo | 26 | 9 | 2,688 | 0,817 | 1,494 | 26,50 % |
| Markowitz (máx. Sharpe) | 26 | 9 | 5,208 | 0,518 | 2,027 | 15,24 % |
| Pesos iguales (26) | 26 | 9 | 5,365 | 0,500 | 1,709 | 18,28 % |

El Agresivo tiene el ENC más bajo y concentra 0,817 en sus dos mayores grupos: es el
menos diversificado por correlación. El Moderado (0,493) y Markowitz (0,518)
reparten mejor. La sensibilidad del corte muestra que el resultado depende del
umbral:

| Corte | Grupos (Agresivo) | Peso 2 mayores | ENC | Lectura |
|---:|---:|---:|---:|---|
| 0,3 | 17 | 0,530 | 5,161 | Más grupos, menor concentración |
| 0,5 | 9 | 0,817 | 2,688 | Caso del contrato |
| 0,7 | 5 | 0,971 | 1,137 | Casi todo el peso en dos grupos |

Por eso la página muestra los tres cortes y no solo el 0,5. El recálculo del
navegador coincide con el archivo para las cinco carteras dentro de `1e-6`.

## 7. T9 · Clustering de activos

Fuente: `data_real/t15/14_clustering_activos.json`.

- 9 grupos, tamaños `[8, 5, 5, 2, 2, 1, 1, 1, 1]`.
- ENC 5,365; peso del mayor grupo 0,3077; peso de los 2 mayores 0,500.
- Silueta **0,279** y cofenética **0,870**.

La silueta baja advierte que los grupos están poco separados; el dendrograma y la
tabla siguen siendo necesarios. La referencia por sector declarado obtiene una
silueta de −0,036, y 1 000 agrupaciones aleatorias con los mismos tamaños dan una
silueta media de −0,305 (p95 −0,208) con `p_valor_silueta = 0`. Es decir, el
clustering aporta una separación que el sector no explica, aunque sea modesta.

## 8. T10 · Series de tiempo

Fuente: `data_real/t15/15_series_tiempo.json`.

Se comparó una media móvil de 20 sesiones con la persistencia (el último cierre) en
los 26 activos, a un paso. **0 de 26 mejoran**; la mejora media del MAE es
**−169,5 %**. El mejor caso es XLP (−156,3 %) y el peor EPU (−197,5 %). La cobertura
media de la banda ±2 desviaciones es 0,812.

**Lectura:** un suavizado no es un modelo de retorno. La cobertura de la banda es
descriptiva y no una garantía de rango futuro. La página muestra la serie, la media,
la banda y la tabla de MAE/RMSE frente a la persistencia.

## 9. T11 · Grafo de correlación

Fuente: `data_real/t15/16_grafo_correlacion.json`.

- 26 nodos y 71 aristas con `r ≥ 0,5`; densidad 0,218 y grado medio 5,462.
- 7 comunidades; nodo más central: **SPY**, con intermediación 0,326.
- HHI de intermediación 0,168 (frente a 1/26 ≈ 0,038 del grafo completo).
- Aristas con umbral 0,3 / 0,5 / 0,7: **150 / 71 / 22**.

La página reconstruye las aristas desde `04_matriz_correlacion_covarianza.json` para
cualquier umbral, no solo para el 0,5 del contrato. SPY actúa como puente entre
comunidades; el resto de la intermediación se reparte entre XLF (0,240), XLRE
(0,197), XLY (0,110) y XLC (0,070).

![Página del grafo de correlación](figuras/grafo.png)

**Figura 5.** `grafo_correlacion.html`: dibujo, métricas y tabla de centralidad para
el umbral 0,5.

## 10. T14 · Interpretabilidad

Fuente: `data_real/t15/17_interpretabilidad.json`.

| Métrica | Modelo | Referencia «siempre sube» | Referencia «momento 20 positivo» |
|---|---:|---:|---:|
| AUC | 0,4965 | 0,5000 | 0,4804 |
| Exactitud | 0,5777 | 0,5780 | 0,4968 |
| Exactitud balanceada | 0,4998 | 0,5000 | 0,4845 |

La muestra tiene 104 067 filas (71 541 de entrenamiento y 32 526 de prueba), 26
activos y una tasa de SUBE en prueba de 0,578. El modelo no supera a la base: sirve
para interpretar qué variables usa, no para recomendar. La razón de momios se
expresa por una desviación estándar de la característica, no por una unidad cruda.

Las importancias de permutación cercanas a cero o negativas (por ejemplo `vol_60`
con −0,0103 y `drawdown_60` con −0,0156) indican que esa variable no ayuda a ordenar
el test. La contradicción entre el coeficiente positivo de `drawdown_60` (0,139) y
su importancia negativa es una señal de inestabilidad: el modelo es explicable, pero
no predictivo. La página muestra coeficientes, razones de momios y ambas
importancias.

![Página de interpretabilidad](figuras/interpretabilidad.png)

**Figura 6.** `interpretabilidad.html`: métricas, coeficientes estandarizados e
importancia por permutación.

## 11. Validación, límites y resultados negativos

### 11.1 Resultados negativos, sin maquillar

| Bloque | Resultado | Referencia | Lectura |
|---|---|---|---|
| M3 | 0 cambios al añadir texto; p = 1,000 | Misma dirección con 3 y 4 señales | La cuarta señal no aportó evidencia |
| T10 | 0 de 26 activos mejoran; MAE medio −169,5 % | Persistencia (último cierre) | El suavizado pierde frente a no modelar |
| T14 | AUC 0,4965; exactitud 0,5777 | «Siempre sube»: 0,5000 y 0,5780 | El clasificador no supera la base |

Estos resultados se explican en las páginas y no se esconden en el informe: son
parte del valor del trabajo porque delimitan qué no funciona.

### 11.2 Límites

- **Datos:** precios de Yahoo Finance vía `yfinance`; pueden tener retraso o errores.
  El universo es fijo (sesgo de supervivencia) y la historia ajustada no es una base
  point-in-time de versiones históricas.
- **Temporal:** embargo de 30 sesiones y prueba fuera de muestra; no se mira el
  futuro. La validación prospectiva de M2 todavía es insuficiente (1 instantánea
  frente a un mínimo de 20 días hábiles).
- **Texto:** el modelo se entrena con mensajes de foro y se aplica a noticias
  (cambio de dominio); la cobertura por activo es desigual y las etiquetas son 551.
- **Clustering:** la silueta de T9 es baja; los grupos son descriptivos, no una
  verdad estructural. El resultado de M4 depende del corte elegido.
- **Series:** la comparación es de un paso; no se extrapola a 30 sesiones.
- **Modelo:** T14 es global y explicativo; no sustituye una validación prospectiva ni
  una decisión de inversión.
- **Sitio:** las páginas del T15 leen siempre `data_real/t15/` y lo avisan; no tienen
  versión sintética en DataLab. El aviso del pie sigue mostrando el modo global.
- **Accesibilidad:** se verificó con axe (0 violaciones), teclado y anchos de 390 y
  1440 px; no se hizo una prueba con lectores de pantalla ni con personas.

## 12. Conclusiones

1. La capa web quedó terminada y verificada: 391/391 pruebas unitarias en verde,
   contratos correctos y las seis páginas funcionando a 1440 px y 390 px, en claro,
   oscuro, inglés y árabe (RTL).
2. El bloque T15 no maquilla resultados negativos: M3 no cambia nada, T10 pierde y
   T14 no supera la base. Esos resultados son parte del valor del trabajo.
3. M4 es el resultado más útil: distingue carteras por concentración y muestra que
   el perfil Agresivo depende de dos grupos.
4. T11 confirma a SPY como nodo central y permite explorar la estructura con tres
   umbrales sin recalcular en Python.

## 13. Referencias

- `data_real/t15/` (ocho contratos JSON y cinco CSV de evidencia).
- `docs/CONTRATO_DATOS_T15.md` (esquema, invariantes y presupuesto).
- `docs/CONTRATO_DATOS.md` (contratos de la línea base).
- `README.md` (arquitectura, modos y comandos).
- `pipeline/README.md` (método del pipeline base).
- Yahoo Finance / `yfinance` (datos de mercado; proyecto no afiliado a Yahoo).
- Nasdaq Markets RSS, BBC Business RSS y las demás fuentes listadas en
  `11_noticias_calidad.json`.
- PlantUML / Kroki (render de los diagramas de `docs/uml/`).

## Anexos

### A. Contratos de datos

Los ocho JSON de `data_real/t15/` se validan con `python py/verificar_t15.py`
(«26 activos, 8 JSON y 5 CSV») y con `tests/datos`. El esquema completo está en
`docs/CONTRATO_DATOS_T15.md`; los porcentajes se guardan como fracción salvo los
campos `_pct`, que ya están multiplicados por 100.

### B. UML

Los cuatro diagramas modificados (M1–M4) están en `docs/uml/` y en `uml/` de la
entrega, en `.puml` (fuente) y `.png`; el pipeline y la regla de cuatro señales
quedan como figuras de apoyo (Figuras 1 y 4):

| Diagrama | Fuente | Figura / entrega |
|---|---|---|
| M1 · Actividades de noticias (BATD) | `T15_05_actividades_noticias.puml` | `uml/` |
| M2 · Componentes con quinto motor | `T15_01_componentes.puml` | Figura 2 |
| M3 · Secuencia de integración | `T15_06_secuencia_integracion.puml` | `uml/` |
| M4 · Clases con quinta cartera | `T15_02_clases.puml` | Figura 3 |

### C. Uso de IA (HPE)

La declaración, los prompts conservados y la verificación de cada respuesta están
en `hpe/` (`README.md`, `prompts.md`, `verificacion.md` y `declaracion.md`). La
herramienta principal fue OpenCode con el modelo DeepSeek V4.1 Flash Free; el equipo
revisó y ejecutó cada cambio. No se inventaron cifras: todas salen de los JSON o de
las salidas de prueba adjuntas.

### D. Evidencias

| Evidencia | Resultado | Archivo |
|---|---|---|
| Pruebas unitarias | 391/391 en verde | `evidencias/node-test.txt` |
| Contratos T15 | 26 activos, 8 JSON y 5 CSV | `evidencias/verificar-t15.txt` |
| Pruebas Python de datos | Ver `QA.md` (modo diario) | `evidencias/python-datos.txt` |
| Navegador y axe | 24 capturas, 0 desbordes, 0 violaciones | `evidencias/capturas/`, `evidencias/qa-results.json` |
| Idiomas | 6 páginas en `en-US` y `ar-EG` (RTL), sin errores ni desbordes | `evidencias/qa-results.json` |
| Teclado y service worker | Foco visible, Enter cambia el umbral, SW activo | `evidencias/qa-results.json` |
| QA | Fecha, entorno y límites | `evidencias/QA.md` |

### E. Reproducibilidad

El pipeline del T15 está en `py/`; los contratos y los CSV de evidencia están en
`data_real/t15/`. Para repetir la validación:

```powershell
python py/verificar_t15.py
node --test "tests/unit/*.test.mjs"
python -m unittest discover -s tests/datos -p "test_*.py" -v
```

La entrega no incluye modelos entrenados ni pesos: el sitio solo lee los contratos
publicados. Volver a entrenar M2 o T14 requiere las dependencias de
`py/requirements.txt` y los datos de `data_real/`.

### F. Respuestas a las preguntas T3

- **M1-1 · Fuente con pocos documentos.** MarketWatch, BBC Business y CNBC
  aportaron 4, 4 y 1 documentos; se mantuvieron en el corpus con su recuento y no
  se usaron para conclusiones por activo. La fuente nueva, Nasdaq Markets RSS,
  respondió HTTP 200 (15 ítems, `robots.txt` disponible) y aportó 3 documentos
  únicos. No se descartó ninguna fuente: se documentó.
- **M1-2 · Casi duplicados que no quitó el título exacto.** La regla de coseno
  (umbral 0,90) descartó 160 documentos; 9 de ellos no tenían el título repetido.
  Dos ejemplos: «Nvidia CEO faces ridicule and rebuke from both parties over affair
  scandal - Reuters» (Google News) frente a la misma nota sin el sufijo (Hacker
  News), coseno 0,929; y «News Corporation Stock: Is Wall Street Bullish or
  Bearish?» frente a «Is Wall Street Bullish or Bearish on News Corporation
  Stock?» (Yahoo), coseno 0,961.
- **M1-3 · Activo con menos cobertura.** XLRE, con 59 documentos únicos (mediana
  73; rango 59–117). No lleva marca de baja confianza porque 59 > 20, pero su
  señal de texto tiene menos evidencia y más error de muestreo; por eso la
  probabilidad se encoge con K = 10 y la página muestra el número de documentos.
- **M1-4 · Últimos 7 días de una sola fuente.** De los 928 documentos conservados
  de la última semana, 383 (41,3 %) son de StockTwits; Google News aporta 20,7 %
  y Yahoo 19,0 %. Cada nota reciente queda en una sola fuente y no hay una
  segunda que confirme el mismo titular: el riesgo es heredar el sesgo de un foro
  y que un pico de un solo medio mueva la mediana.
- **M2-1 · Motor recomendado.** El LLM cubre 72,6 % y su
  exactitud 0,745 supera la tasa base 0,708 (balanceada 0,697). Para precisión, el
  DistilRoBERTa financiero: 0,795 balanceada, 0,778 de exactitud y 29,27 ms por
  documento (16,13 s para 551). Si hay que elegir uno solo, el LLM, porque el
  DistilRoBERTa deja sin etiqueta a 6 de cada 10 mensajes; el segundo se usa como
  segunda opinión y corre por lotes fuera del sitio.
- **M2-2 · Mensajes contradictorios.** En 107 de 551 (19,4 %) hay al menos un
  motor positivo y otro negativo. El sistema no fuerza consenso: conserva la
  etiqueta de cada motor, muestra el desacuerdo y la señal de texto usa la
  probabilidad del modelo, no un voto de mayoría; así el desacuerdo no se
  convierte por sí solo en una recomendación.
- **M2-3 · AUC al quitar el nombre del activo.** No baja: sube de 0,534 a 0,597
  (+0,063; IC 95 % del modelo base 0,450–0,620). Significa que el ticker y el
  nombre añadían ruido y que el modelo no aprendía una regla útil del activo; la
  señal es débil en ambos casos.
- **M2-4 · Evidencia para afirmar que predice el precio.** Una validación
  prospectiva de al menos 20 días hábiles (hoy hay 1 instantánea), un IC del AUC
  que excluya 0,5 y retornos realizados fuera de muestra. Reunir 20 días hábiles
  tarda unas 4 semanas; para una conclusión estable hacen falta varios meses.
- **M3-1 · Activos que cambian al añadir texto.** 0 de 26. El texto quedó por
  encima de la mediana en 13 de 26, pero donde no votó el empate 2-2 lo
  resolvieron los clasificadores, que ya decían SUBE; la dirección final no se
  movió.
- **M3-2 · Prueba de permutación.** p = 1,000 con 2 000 barajadas y semilla 2026:
  el cambio real (0) es igual a la media del azar (0) y al p95 (0); no se
  distingue de barajar la señal de texto.
- **M3-3 · Modelos desplegados y obstáculo.** En el navegador se recalculan
  Markowitz, NSGA-II, NSGA-III, el backtesting y el clustering de carteras con sus
  métricas; clasificación, regresión, series, grafo e interpretabilidad leen
  resultados ya calculados. No se entrenan en el navegador los clasificadores, la
  regresión, el texto ni los transformers: se entrenan en Python. El obstáculo
  fue que el navegador no puede llamar a Yahoo Finance (CORS) ni entrenar esos
  modelos; lo pesado se precalcula y el sitio solo hace aritmética con los contratos.
- **M3-4 · Referencias ingenuas.** T14 no supera a «siempre sube» (AUC 0,4965
  frente a 0,5000; exactitud 0,5777 frente a 0,5780), pero sí a «momento 20
  positivo» (AUC 0,4804; exactitud 0,4968; balanceada 0,4845). Los clasificadores
  quedan en la tasa base (regresión logística: 0,5607; AUC 0,5409; el resto,
  AUC 0,474–0,536). El modelo de texto (AUC 0,534; IC incluye 0,5) tampoco
  supera la base.
- **M4-1 · Cartera menos diversificada.** Agresivo: ENC 2,688 y peso de los 2
  mayores grupos 0,817. Lo muestra mejor el peso de los 2 mayores: el ENC engaña
  con muchos grupos pequeños; el Agresivo tiene 9 grupos como Markowitz pero
  concentra 81,7 % en dos.
- **M4-2 · Corte de 0,5 a 0,7.** El Agresivo pasa de 9 a 5 grupos, el peso de los
  2 mayores de 0,817 a 0,971 y el ENC de 2,688 a 1,137. La conclusión se refuerza,
  pero la magnitud no es comparable con el corte 0,5; por eso la página muestra
  los tres cortes.
- **M4-3 · Dos carteras casi iguales.** Moderado y Markowitz: ENC 5,559 frente a
  5,208; peso 2 mayores 0,493 frente a 0,518; DR 1,954 frente a 2,027; volatilidad
  15,53 % frente a 15,24 %. Para el usuario implican casi el mismo riesgo y
  diversificación; la elección no debe venderse como una diferencia fuerte y
  conviene decidir por costo, liquidez o preferencia sectorial.
- **M4-4 · Límites del reporte.** La silueta de T9 es 0,279 porque los activos de
  un mismo sector se correlacionan y los grupos se solapan; es descriptivo, no
  estructural. No certifica una cartera porque no evalúa retorno fuera de muestra
  ni costos: mide concentración (ENC), diversificación (DR) y volatilidad
  histórica; decidir exige backtesting prospectivo.
