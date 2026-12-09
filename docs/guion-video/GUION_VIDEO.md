# Guion del video expositivo · TG15 Equipo B

**Duración objetivo:** 9 minutos (límite de la guía: 8 a 10).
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

| # | Integrante | Bloque | Desde | Hasta | Qué se ve en pantalla |
|---|---|---|---|---|---|
| 1 | Integrante 1 | Apertura | 0:00 | 0:25 | Portada del sistema |
| 2 | Integrante 2 | Arquitectura | 0:25 | 1:15 | Diagrama de componentes |
| 3 | Integrante 3 | Arquitectura | 1:15 | 2:00 | GitHub: repo, Actions, Pages |
| 4 | Integrante 4 | Demo M1 | 2:00 | 2:50 | `noticias.html` |
| 5 | Integrante 5 | Demo M2 | 2:50 | 3:40 | `noticias.html` (señal de texto) |
| 6 | Integrante 6 | Demo M3 | 3:40 | 4:30 | `noticias.html` (recomendación) |
| 7 | Integrante 7 | Demo M4 | 4:30 | 5:20 | `clustering_carteras.html` + «Enviar al módulo de clustering» |
| 8 | Integrante 8 | Demo T9 y T11 | 5:20 | 6:00 | `clustering_activos.html`, `grafo_correlacion.html` |
| 9 | Integrante 9 | Honestidad | 6:00 | 7:00 | `series_tiempo.html`, `interpretabilidad.html` |
| 10 | Integrante 10 | Honestidad | 7:00 | 8:00 | `docs/informe` o tabla de límites |
| 11 | Integrante 11 | Cierre | 8:00 | 9:00 | Portada + conclusión |

**Regla del reparto:** cada uno habla una sola vez, 40 a 55 segundos, y mientras
habla es él quien mueve el ratón. Nada de leer mirando la cámara sin operar.

---

## Bloque 1 · Apertura y arquitectura (0:00 – 2:00)

### Integrante 1 (0:00 – 0:25)

> «Buenos días, somos el Equipo B de Minería de Datos. Les presentamos el Sistema
> Web Integrado Investing AI: noticias, sentimiento, clustering de carteras y los
> modelos de los temas 9 a 14, todo publicado como un sitio estático. En los
> próximos nueve minutos mostramos la arquitectura, operamos el sitio en vivo y
> decimos con claridad qué no pudimos probar.»

Mostrar la portada del sistema ya cargada.

### Integrante 2 (0:25 – 1:15)

> «Esta es la arquitectura. Arriba, dos fuentes de datos: precios de Yahoo Finance
> con `yfinance` y noticias de once fuentes RSS y APIs. Abajo, el pipeline en Python:
> once módulos que recolectan, deduplican, puntúan el sentimiento, agrupan carteras
> y entrenan los modelos. El pipeline no habla con el navegador: escribe archivos
> JSON en `data_real/t15`. El sitio es HTML, CSS y JavaScript puros; lee esos JSON
> con `fetch` y dibuja los gráficos con ECharts. No hay servidor de aplicaciones ni
> base de datos: por eso puede vivir en GitHub Pages.»

Mostrar `docs/uml/T15_01_componentes.png` y señalar el flujo Python → JSON → sitio.

### Integrante 3 (1:15 – 2:00)

> «Ese contrato entre Python y el sitio son ocho JSON del T15, uno por módulo, con
> fecha y método declarados. Se validan dos veces: en Python con
> `verificar_t15.py`, que confirma 26 activos, 8 JSON y 5 CSV, y en el navegador
> con las pruebas de contratos. Además, cada push a `main` dispara GitHub Actions:
> tres trabajos —pruebas, secretos y end-to-end— y la publicación en Pages. La
> última ejecución terminó en verde, y esa es la que están viendo.»

Mostrar la pestaña Actions con la ejecución en verde y luego el repo.

---

## Bloque 2 · Demostración en vivo (2:00 – 6:00)

### Integrante 4 (2:00 – 2:50) · M1, noticias y calidad

> «Entramos a Noticias. El corpus tiene 2 173 documentos y quedan 2 013 únicos tras
> la deduplicación. La guía pedía reemplazar el título exacto por casi duplicados
> con coseno mayor a 0,9 sobre TF-IDF: eso detectó 220 pares. Tenemos once fuentes,
> una de ellas nueva y documentada con su `robots.txt`. La tabla muestra cobertura
> por activo: mediana de 73 documentos y mínimo 59 en XLRE. Ningún activo cae por
> debajo del mínimo de 20 documentos que la guía marca como baja confianza; aun
> así, XLRE es el menos cubierto y lo decimos.»

### Integrante 5 (2:50 – 3:40) · M2, señal de texto

> «Cada activo recibe una señal de texto entre 0 y 1: probabilidad de ánimo
> alcista. La construimos con cinco motores: VADER, un modelo de lenguaje, FinBERT,
> un LLM y un quinto motor que agregamos nosotros, DistilRoBERTa financiero. Se
> evalúan contra 551 mensajes etiquetados. El clasificador de texto da AUC 0,534
> frente a una tasa base de 0,458: mejor, pero débil. El quinto motor opina solo en
> el 39 % de los textos, aunque cuando opina acierta: exactitud balanceada 0,795.
> Y la ablación es incómoda: si quitamos el nombre del activo, el AUC sube 0,063.
> Es decir, parte de la señal era reconocer el ticker, no el sentimiento.»

> «Un aviso que conviene dejar claro: las páginas del curso —clasificación,
> regresión, optimizador— usan el escenario sintético de la línea base y lo dicen
> en pantalla; los módulos del T15 usan datos reales del 8 de diciembre, noticias
> descargadas y precios de Yahoo Finance.»

### Integrante 6 (3:40 – 4:30) · M3, recomendación con fuerza

> «La recomendación combina cuatro señales: clasificadores, regresión, tendencia y
> texto. Cada una vota, y se recomienda SUBE con tres o cuatro votos, BAJA con uno
> o ninguno, y el empate 2-2 lo deciden los clasificadores. Hoy las 26
> recomendaciones son SUBE con las tres primeras señales, y al agregar el texto no
> cambia ninguna: cero cambios. Lo probamos con 2 000 permutaciones de la señal de
> texto y el valor p es 1,000. La conclusión honesta es que el texto no aportó
> información nueva en este corte. La página muestra la fuerza de cada
> recomendación y el detalle de los cuatro votos.»

### Integrante 7 (4:30 – 5:20) · M4, «Enviar» una cartera

> «Pasamos a Clustering de carteras. El sistema arma cinco carteras. Elijo
> Conservador, que tiene 15 activos, y presiono «Enviar al módulo de clustering».
> El sitio recalcula el dendrograma en el navegador: 7 grupos, ENC 5,83 y razón de
> diversificación 2,34. Cambio a Agresivo: 26 activos, 9 grupos, pero ENC 2,69 y el
> grupo mayor pesa 51 %. Es decir, tiene más activos y está menos diversificada:
> eso es exactamente lo que el ENC sirve para mostrar. Con «Comparar las cuatro
> carteras», la tabla queda alineada y el anuncio dice cuál concentra más:
> Agresivo. El botón no manda nada a un servidor; el cálculo ocurre en la página
> con los datos del JSON.»

### Integrante 8 (5:20 – 6:00) · T9 y T11

> «En Clustering de activos, el jerárquico sobre 1 menos correlación deja 9 grupos,
> con silueta 0,279 y correlación cofenética 0,870. En el grafo de correlación, con
> umbral 0,5 hay 71 aristas y el nodo más central es SPY, que es lo esperable en
> una canasta de acciones estadounidenses. La tabla accesible repite los mismos
> datos del gráfico.»

---

## Bloque 3 · Honestidad (6:00 – 8:00)

### Integrante 9 (6:00 – 7:00)

> «Ahora lo que no salió bien. Series de tiempo: probamos una media móvil de 20
> sesiones contra la persistencia, que es repetir el último cierre. En los 26
> activos la mejora es negativa, menos 169,5 % de MAE, y no mejora ninguno. La
> publicamos así. Interpretabilidad: el clasificador de tendencia a 30 sesiones da
> AUC 0,4965, que es azar; sirve para leer coeficientes, no para recomendar.
> Validación prospectiva: tenemos una sola instantánea y el mínimo declarado es 20
> días hábiles, así que no concluimos nada. Y el universo es fijo de 26 activos,
> con sesgo de supervivencia. Nada de esto es asesoría de inversión.»

### Integrante 10 (7:00 – 8:00)

> «Qué falta y por qué. El optimizador con `cvxpy` de la línea base no lo
> ejecutamos en nuestros equipos, así que no lo presentamos como resultado propio.
> Las traducciones a los once idiomas son de IA y no las revisó un hablante nativo.
> No hicimos pruebas con lectores de pantalla ni con personas: usamos axe, teclado
> y anchos de 390 y 1440 píxeles, que no es lo mismo. Este video lo grabamos
> nosotros, sin voz sintética ni generación de video; las herramientas de IA se
> usaron para el código y están declaradas en el repositorio.»

---

## Bloque 4 · Cierre (8:00 – 9:00)

### Integrante 11 (8:00 – 9:00)

> «El reparto fue por capas: datos, modelos, interfaz y pruebas. Lo que aprendimos
> es que el trabajo difícil no fue el gráfico, sino el contrato: dejar por escrito
> qué significa cada campo y probarlo. Y que un resultado negativo, publicado con
> su referencia ingenua, vale más que uno ajustado para que se vea bien. El sitio
> queda publicado en `sebastian2217.github.io/EquipoB-DM-unmsm`, el código en
> GitHub y el informe con las 16 preguntas del T3. Gracias.»

---

## Antes de grabar

1. Sitio abierto y con los JSON ya cargados (recargar una vez y esperar).
2. Zoom del navegador al 110 % y ventana sin marcadores ni notificaciones.
3. Cerrar correo, WhatsApp y cualquier pestaña personal: el video es público.
4. Micrófono probado; un solo audio para todos (grabar con el mismo equipo).
5. Ensayo completo cronometrado al menos una vez. Si pasan de 10:00, recortar la
   demo de T9/T11, no la honestidad.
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
