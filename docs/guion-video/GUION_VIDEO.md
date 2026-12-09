# Guion del video expositivo · TG15 Equipo B

**Duración objetivo:** 8:50 (límite de la guía: 8 a 10).
**Formato:** video propio, sin IA generativa. Hablan los 11 integrantes y el sistema
se opera en vivo sobre el sitio publicado.
**Lo que evalúa la rúbrica (sección 8):**

| Criterio | Peso | Qué hay que ver |
|---|---|---|
| Video propio, sin IA | requisito | Se ve y se oye a los integrantes y al sistema operando |
| Explicación de la arquitectura | 40 % | Diagrama de componentes y flujo de datos explicados con propiedad |
| Demostración operando el sitio | 40 % | Todo en vivo, sin cortes que oculten fallas |
| Claridad y tiempo | 20 % | Entre 8 y 10 minutos, audio claro |

**Sistema:** <https://sebastian2217.github.io/EquipoB-DM-unmsm/>
**Repositorio:** <https://github.com/Sebastian2217/EquipoB-DM-unmsm>
**Diagrama para mostrar:** `docs/uml/T15_01_componentes.png`

---

## Reparto y tiempos

| # | Integrante | Parte (como en la encuesta) | Desde | Hasta | Qué se ve en pantalla |
|---|---|---|---|---|---|
| 1 | Integrante 1 | 1. Presentación | 0:00 | 0:30 | Portada del sistema |
| 2 | Integrante 2 | 2. Diagrama de componentes | 0:30 | 1:10 | `T15_01_componentes.png` |
| 3 | Integrante 3 | 3. Actions | 1:10 | 1:35 | GitHub → Actions |
| 4 | Integrante 4 | 4. Repositorio | 1:35 | 2:00 | GitHub → raíz del repo |
| 5 | Integrante 5 | 5. M1 noticias · **+ M2** | 2:00 | 3:35 | `noticias.html` |
| 6 | Integrante 6 | 6. M4 clustering de carteras · **+ M3** | 3:35 | 4:55 | `noticias.html` → `clustering_carteras.html` |
| 7 | Integrante 7 | 7. T9 clustering de activos | 4:55 | 5:35 | `clustering_activos.html` |
| 8 | Integrante 8 | 8. T11 grafo | 5:35 | 6:10 | `grafo_correlacion.html` |
| 9 | Integrante 9 | 9. T10 series | 6:10 | 6:55 | `series_tiempo.html` |
| 10 | Integrante 10 | 10. T14 interpretabilidad | 6:55 | 7:40 | `interpretabilidad.html` |
| 11 | Integrante 11 | 11. Informe (sección 11.2 Límites) | 7:40 | 8:50 | PDF del informe, sección 11.2 |

**Nota sobre el reparto.** La encuesta tiene 11 partes y 10 votos: la parte 11
(Informe, 11.2 Límites) quedó sin votar, así que la asigna el Integrante 11.
Además, la encuesta no incluye **M2 (señal de texto)** ni **M3 (recomendación con
fuerza)**, que sí evalúa la rúbrica. Para no cambiar el reparto elegido, M2 va
dentro de la parte 5 (M1) y M3 dentro de la parte 6 (M4); ambos módulos se ven en
`noticias.html`, la misma página de M1.

**Regla del reparto:** cada uno habla una sola vez y mientras habla mueve el ratón.
Nada de leer mirando la cámara sin operar.

---

## Enlaces por parte

Todos son públicos y se abren sin iniciar sesión. Deja las pestañas abiertas en este
orden antes de grabar.

| # | Parte | Enlace | Respaldo local |
|---|---|---|---|
| 1 | Presentación | <https://sebastian2217.github.io/EquipoB-DM-unmsm/> | — |
| 2 | Diagrama de componentes | <https://github.com/Sebastian2217/EquipoB-DM-unmsm/blob/main/docs/uml/T15_01_componentes.png> | `docs/uml/T15_01_componentes.png` |
| 3 | Actions | <https://github.com/Sebastian2217/EquipoB-DM-unmsm/actions> | — |
| 4 | Repositorio | <https://github.com/Sebastian2217/EquipoB-DM-unmsm> | — |
| 5 | M1 + M2 | <https://sebastian2217.github.io/EquipoB-DM-unmsm/noticias.html> | — |
| 6 | M3 + M4 | <https://sebastian2217.github.io/EquipoB-DM-unmsm/noticias.html> → <https://sebastian2217.github.io/EquipoB-DM-unmsm/clustering_carteras.html> | — |
| 7 | T9 clustering de activos | <https://sebastian2217.github.io/EquipoB-DM-unmsm/clustering_activos.html> | — |
| 8 | T11 grafo | <https://sebastian2217.github.io/EquipoB-DM-unmsm/grafo_correlacion.html> | — |
| 9 | T10 series | <https://sebastian2217.github.io/EquipoB-DM-unmsm/series_tiempo.html> | — |
| 10 | T14 interpretabilidad | <https://sebastian2217.github.io/EquipoB-DM-unmsm/interpretabilidad.html> | — |
| 11 | Informe, sección 11.2 | <https://github.com/Sebastian2217/EquipoB-DM-unmsm/blob/main/docs/informe/TG15_GrupoB_Informe.pdf#page=12> | `docs/informe/TG15_GrupoB_Informe.pdf`, p. 12 |

En la parte 6 se empieza en `noticias.html` (recomendación) y se salta a
`clustering_carteras.html` (carteras). En la parte 11, el PDF abre en la página 12;
si el visor ignora el `#page=12`, bajar hasta «11.2 Límites».

---

## Bloque A · Apertura y arquitectura (0:00 – 2:00)

### Integrante 1 · 1. Presentación (0:00 – 0:30)

> «Buenos días, somos el Equipo B de Minería de Datos. Les presentamos el Sistema
> Web Integrado Investing AI: noticias, sentimiento, clustering de carteras y los
> modelos de los temas 9 a 14, publicado como sitio estático. En los próximos nueve
> minutos vemos la arquitectura, operamos el sitio en vivo y decimos con claridad
> qué no pudimos probar.»

Mostrar la portada ya cargada.

### Integrante 2 · 2. Diagrama de componentes (0:30 – 1:10)

> «Esta es la arquitectura. Arriba, dos fuentes de datos: precios de Yahoo Finance
> con `yfinance` y noticias de once fuentes RSS y APIs. Abajo, el pipeline en
> Python: módulos que recolectan, deduplican, puntúan el sentimiento, agrupan
> carteras y entrenan los modelos. El pipeline no habla con el navegador: escribe
> archivos JSON en `data_real/t15`. El sitio es HTML, CSS y JavaScript puros; lee
> esos JSON con `fetch` y dibuja los gráficos con ECharts. No hay servidor de
> aplicaciones ni base de datos: por eso puede vivir en GitHub Pages.»

Mostrar `docs/uml/T15_01_componentes.png` y señalar el flujo Python → JSON → sitio.

### Integrante 3 · 3. Actions (1:10 – 1:35)

> «Cada push a `main` dispara GitHub Actions: tres trabajos —pruebas, secretos y
> end-to-end— y la publicación en Pages. La última ejecución terminó en verde, y esa
> es la que están viendo.»

Mostrar la pestaña Actions con la ejecución verde.

### Integrante 4 · 4. Repositorio (1:35 – 2:00)

> «El repositorio tiene el sitio, el pipeline en Python, los ocho contratos JSON del
> T15, las pruebas y el informe. En local se levanta con `python -m http.server` y
> las 391 pruebas corren con `node --test`. El README separa qué se ejecuta en Python
> y qué en el navegador.»

Mostrar la raíz del repositorio y el README.

---

## Bloque B · Demostración en vivo (2:00 – 4:55)

### Integrante 5 · 5. M1 noticias + M2 señal de texto (2:00 – 3:35)

> «Entramos a Noticias. El corpus tiene 2 173 documentos y quedan 2 013 únicos tras
> la deduplicación. La guía pedía reemplazar el título exacto por casi duplicados
> con coseno mayor a 0,9 sobre TF-IDF: eso detectó 220 pares. Tenemos once fuentes,
> una de ellas nueva y documentada con su `robots.txt`. La tabla muestra cobertura
> por activo: mediana de 73 documentos y mínimo 59 en XLRE. Ningún activo cae por
> debajo del mínimo de 20 documentos que la guía marca como baja confianza; aun así,
> XLRE es el menos cubierto y lo decimos.»

> «Cada activo recibe una señal de texto entre 0 y 1: probabilidad de ánimo alcista.
> La construimos con cinco motores: VADER, un modelo de lenguaje, FinBERT, un LLM y
> un quinto motor que agregamos nosotros, DistilRoBERTa financiero. Se evalúan contra
> 551 mensajes etiquetados. El clasificador de texto da AUC 0,534 frente a una tasa
> base de 0,458: mejor, pero débil. El quinto motor opina solo en el 39 % de los
> textos, aunque cuando opina acierta: exactitud balanceada 0,795. Y la ablación es
> incómoda: si quitamos el nombre del activo, el AUC sube 0,063. Es decir, parte de
> la señal era reconocer el ticker, no el sentimiento.»

> «Un aviso que conviene dejar claro: las páginas del curso —clasificación,
> regresión, optimizador— usan el escenario sintético de la línea base y lo dicen en
> pantalla; los módulos del T15 usan datos reales del 8 de diciembre, noticias
> descargadas y precios de Yahoo Finance.»

### Integrante 6 · 6. M4 carteras + M3 recomendación (3:35 – 4:55)

> «La recomendación combina cuatro señales: clasificadores, regresión, tendencia y
> texto. Cada una vota: SUBE con tres o cuatro votos, BAJA con uno o ninguno, y el
> empate 2-2 lo deciden los clasificadores. Hoy las 26 recomendaciones son SUBE con
> las tres primeras señales, y al agregar el texto no cambia ninguna: cero cambios.
> Lo probamos con 2 000 permutaciones de la señal de texto y el valor p es 1,000. La
> conclusión honesta es que el texto no aportó información nueva en este corte.»

> «Ahora pasamos a Clustering de carteras. El sistema arma cinco carteras. Elijo
> Conservador, que tiene 15 activos, y presiono «Enviar al módulo de clustering».
> El sitio recalcula el dendrograma en el navegador: 7 grupos, ENC 5,83 y razón de
> diversificación 2,34. Cambio a Agresivo: 26 activos, 9 grupos, pero ENC 2,69 y el
> grupo mayor pesa 51 %. Tiene más activos y está menos diversificada: eso es lo que
> el ENC sirve para mostrar. Con «Comparar las cuatro carteras», la tabla queda
> alineada y el anuncio dice cuál concentra más: Agresivo. El botón no manda nada a
> un servidor; el cálculo ocurre en la página.»

---

## Bloque C · Modelos del curso (4:55 – 7:40)

### Integrante 7 · 7. T9 clustering de activos (4:55 – 5:35)

> «En Clustering de activos, el jerárquico sobre 1 menos correlación deja 9 grupos,
> con silueta 0,279 y correlación cofenética 0,870. La silueta es baja: los grupos
> son descriptivos, no una verdad estructural. La página muestra además cómo cambia
> el corte, para que se vea cuánto depende de esa decisión.»

### Integrante 8 · 8. T11 grafo (5:35 – 6:10)

> «En el grafo de correlación, con umbral 0,5 hay 71 aristas y el nodo más central
> es SPY, lo esperable en una canasta de acciones estadounidenses. Se puede cambiar
> el umbral y el grafo se recalcula en el navegador. La tabla accesible repite los
> mismos datos del gráfico.»

### Integrante 9 · 9. T10 series (6:10 – 6:55)

> «Series de tiempo: probamos una media móvil de 20 sesiones contra la persistencia,
> que es repetir el último cierre. En los 26 activos la mejora es negativa, menos
> 169,5 % de MAE, y no mejora ninguno. La banda cubre el 81,2 % de los cierres, pero
> el pronóstico puntual pierde: la publicamos así, sin ajustarla para que gane.»

### Integrante 10 · 10. T14 interpretabilidad (6:55 – 7:40)

> «Interpretabilidad: el clasificador de tendencia a 30 sesiones da AUC 0,4965, que
> es azar. El modelo es global y explicativo: sirve para leer los coeficientes y
> entender qué pesa, no para recomendar. Por eso la página muestra las variables y
> su referencia ingenua, y no un porcentaje de acierto que no existe.»

---

## Bloque D · Límites y cierre (7:40 – 8:50)

### Integrante 11 · 11. Informe, sección 11.2 Límites (7:40 – 8:50)

> «Cierro con los límites, que están en el informe, sección 11.2. Los precios vienen
> de Yahoo y pueden tener retraso; el universo es fijo, con sesgo de supervivencia.
> La validación prospectiva sigue siendo una sola instantánea frente a un mínimo de
> 20 días hábiles. El texto se entrena en foros y se aplica a noticias, con cobertura
> desigual. En series, la comparación es de un paso y no se extrapola a 30 sesiones.
> Probamos accesibilidad con axe, teclado y anchos de 390 y 1440 píxeles, pero no con
> lectores de pantalla ni con personas. El optimizador con `cvxpy` de la línea base
> no lo ejecutamos, así que no lo presentamos como resultado propio; las traducciones
> a los doce idiomas completos son de IA y no las revisó un hablante nativo. Este
> video lo grabamos nosotros, sin voz sintética ni generación de video. Nada de esto
> es asesoría de inversión. Gracias.»

Mostrar la sección 11.2 del PDF; al final, volver a la portada.

---

## Antes de grabar

1. Sitio abierto y con los JSON ya cargados (recargar una vez y esperar).
2. Zoom del navegador al 110 % y ventana sin marcadores ni notificaciones.
3. Cerrar correo, WhatsApp y cualquier pestaña personal: el video es público.
4. Micrófono probado; un solo audio para todos (grabar con el mismo equipo).
5. Ensayo completo cronometrado al menos una vez. Si pasan de 10:00, recortar la
   demo de T9/T11, no los límites.
6. Grabar la pantalla completa, no ventanas: así no hay cortes que parezcan montaje.

## Plan B si algo falla en vivo

No cortar. Narrarlo: «el gráfico no cargó; recargo y mientras tanto explico qué
debería mostrar». La rúbrica premia «todo en vivo, sin cortes que oculten fallas»;
un fallo explicado no resta, uno escondido sí.

## Frases que no se deben decir

- «El modelo predice el precio» → «el modelo estima una probabilidad».
- «Da ganancia segura» → «el resultado es simulado y puede fallar».
- «El texto mejora la recomendación» → «en este corte no cambió ninguna».
- «Todo el sistema es sintético» → «el curso usa datos sintéticos; el T15, datos reales».
