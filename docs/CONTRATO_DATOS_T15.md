# Contrato de datos del T15 (carpeta `data_real/t15/`)

Este documento describe los archivos que produce el pipeline del Tema 15 y que consumen
las páginas nuevas del sitio. Complementa a `docs/CONTRATO_DATOS.md` (contratos de la
línea base); no lo sustituye.

## Por qué una carpeta `t15/`

La guía B03 pide los contratos `11_*`, `12_*` y `13_*`. La línea base ya usa esos
números para `11_watchlist_alertas_portafolio_demo.json`, `12_leaderboard_liga.json` y
`13_patrones_y_parametros.json`. Para no romper las páginas ni las pruebas existentes,
los artefactos del T15 viven en `data_real/t15/` y conservan el número que les
corresponde dentro del tema:

| Archivo | Modelo | Página que lo consume |
|---|---|---|
| `11_noticias_calidad.json` | M1 · noticias y calidad del corpus | `noticias.html` |
| `12_senal_texto.json` | M2 · sentimiento y señal de texto | `noticias.html` |
| `13_clustering_carteras.json` | M4 · clustering de carteras | `clustering_carteras.html` |
| `14_clustering_activos.json` | T9 · clustering de activos | `clustering_activos.html` |
| `15_series_tiempo.json` | T10 · series de tiempo | `series_tiempo.html` |
| `16_grafo_correlacion.json` | T11 · grafo de correlación | `grafo_correlacion.html` |
| `17_interpretabilidad.json` | T14 · interpretabilidad | `interpretabilidad.html` |
| `18_regla_cuatro_senales.json` | M3 · regla de cuatro señales | `noticias.html` |

Las páginas cargan con `EIA.datos("t15/<archivo>", { modo: "real" })`; en Modo DataLab
(`modo: "profesor"`) esa ruta no existe y la página debe mostrar el estado «sin datos
para este modo», nunca inventar cifras.

## Reglas comunes

- UTF-8 sin BOM, saltos de línea `\n`, JSON con `ensure_ascii=false` e `indent=1`.
- Sin `NaN` ni `Infinity`: el escritor común los convierte en `null`.
- Semilla global `2026` (`py/comun.py`). Toda métrica aleatoria declara sus repeticiones.
- Los precios y la matriz de covarianza salen de `data_real/`; nunca de `data/`.
- Ninguna cifra del sitio se escribe a mano: se lee de estos archivos o se deriva y se
  declara la fórmula.
- Los porcentajes se guardan como número (`0.279` = 27,9 %) salvo los campos cuyo
  nombre termina en `_pct`, que ya están multiplicados por 100.
- **Presupuesto de tamaño:** la base de `data_real/` conserva su tope de 15 MB
  (JSON, sin `t15/`). Los contratos y CSV del T15 tienen un tope propio de 3 MB;
  hoy ocupan unos 2,5 MB. La prueba `tests/datos/test_entrega.py` comprueba ambos
  topes por separado, y `py/verificar_t15.py` valida la estructura.

## 11 · `11_noticias_calidad.json`

Productor: `py/m1_noticias.py`.

```
{
  "fecha_corte": "YYYY-MM-DD",
  "metodo": { "agente", "deduplicacion", "vectorizador", "umbral_casi_duplicado",
              "dias_recientes", "minimo_documentos_confianza" },
  "corpus": { "documentos", "documentos_unicos", "duplicados_titulo_exacto",
              "pares_casi_duplicados", "pct_repeticion_global", "fuentes",
              "n_fuentes", "documentos_fuente_nueva", "sin_activo_asignado" },
  "fuentes": [ { "nombre", "url", "licencia", "robots", "ok", "items", "estado_http" } ],
  "tabla_activos": [ { "ticker", "documentos", "documentos_unicos", "fuentes",
                       "pct_repeticion", "pct_ultimos_7d", "baja_confianza",
                       "documentos_fuente_nueva" } ],
  "cobertura": { "min", "max", "mediana", "activo_menos_cubierto",
                 "activos_baja_confianza" },
  "ejemplos_casi_duplicados": [ { "a", "b", "fuente_a", "fuente_b", "coseno" } ],
  "limites": [ "..." ]
}
```

Invariantes: `documentos_unicos <= documentos`; `pct_repeticion ∈ [0,1]`;
`baja_confianza == (documentos_unicos < minimo_documentos_confianza)`.

## 12 · `12_senal_texto.json`

Productor: `py/m2_sentimiento.py`.

```
{
  "fecha", "descripcion",
  "modelo": { "tipo", "caracteristicas", "entrenamiento", "division",
              "n_train", "n_test", "auc_prueba", "auc_ic95", "tasa_base_prueba",
              "encogimiento_K", "semilla" },
  "motores": { "<motor>": { "cobertura", "exactitud", "exactitud_balanceada",
                            "f1_macro", "exactitud_sobre_todos", ... } },
  "quinto_motor": { "modelo", "por_que", "cobertura", "exactitud_balanceada",
                    "tiempo_s", "ms_documento" },
  "ablacion": { "metodo", "auc_con_palabras", "auc_sin_palabras", "delta_auc",
                "n_train", "n_test", "palabras_retiradas", "lectura" },
  "encogimiento": { "K_probados", "K_base", "cambian_con_K3", "cambian_con_K30",
                    "n_cambian_K3", "n_cambian_K30", "tabla" },
  "activos": { "<ticker>": { "prob_texto", "prob_media_sin_encoger", "n_docs",
                             "n_fuentes", "confianza", "senal", "prob_k3",
                             "prob_k30" } },
  "cobertura": { ... },
  "validacion_prospectiva": { "instantaneas_prospectivas",
                              "dias_historial_retrospectivo", "fechas",
                              "minimo_dias", "puede_concluir", "mensaje" },
  "advertencia", "limites"
}
```

Invariantes: `prob_texto`, `prob_k3`, `prob_k30` ∈ [0,1]; `senal ∈ {SUBE,BAJA}`;
`confianza ∈ {alta,media,baja}`; hay una entrada por cada ticker del universo.
`validacion_prospectiva.puede_concluir` solo es `true` con ≥ 20 instantáneas
prospectivas; con una sola debe ser `false`.

## 13 · `13_clustering_carteras.json`

Productor: `py/m4_carteras.py`.

```
{
  "fecha", "modo", "descripcion",
  "contrato": { "entrada", "distancia", "enlace", "corte", "cortes_probados",
                "tolerancia", "quinta_cartera" },
  "carteras": { "<nombre>": { "activos", "grupos", "ENC", "peso_mayor_grupo",
                              "peso_2_mayores", "DR", "corr_media_pond",
                              "cofenetica", "silueta", "volatilidad_anual_pct",
                              "detalle_grupos", "pesos_usados", "origen" } },
  "sensibilidad_corte": [ { "corte", "cartera", "grupos", "ENC",
                            "peso_mayor_grupo", "peso_2_mayores", "DR" } ],
  "quinta_cartera": { "nombre", "metricas", "grupos" },
  "comparacion": [ { "cartera", "ENC", "peso_2_mayores", "DR",
                     "volatilidad_anual_pct" } ],
  "validacion": { "referencia", "regla" },
  "lectura": [ "..." ]
}
```

Invariantes por cartera: `sum(pesos_usados) = 1` (tolerancia 1e-6);
`detalle_grupos` es una partición de los activos con peso > 0; `ENC = 1/Σ w_g²`;
`DR = Σ w_i σ_i / σ_cartera`; `volatilidad_anual_pct` en porcentaje anual.
La página debe recalcular ENC, peso de los 2 mayores y DR desde
`data_real/04_matriz_correlacion_covarianza.json` y comparar con este JSON con
tolerancia `1e-6`; si no coincide, muestra el valor del navegador y avisa.

## 14 · `14_clustering_activos.json` (T9)

Productor: `py/t9_clustering_activos.py`.

Claves: `fecha`, `modo`, `descripcion`, `metodo`, `tickers`,
`matriz_distancias` (26×26, diagonal 0), `dendrograma` (`orden`, `merge`),
`grupos` (lista de listas), `metricas` (`grupos`, `tamanos`, `ENC`,
`peso_mayor_grupo`, `peso_2_mayores`, `silueta`, `cofenetica`),
`sensibilidad_corte` (0,3/0,5/0,7), `referencia_ingenuas`
(`sector_declarado`, `aleatoria_mismos_tamanos`), `lectura`.

Invariantes: `matriz_distancias` simétrica con diagonal 0; los grupos son una
partición exacta de `tickers`; `silueta` ∈ [-1,1].

## 15 · `15_series_tiempo.json` (T10)

Productor: `py/t10_series.py`.

Por activo: `n_observaciones`, `n_prueba`, `mae_modelo`, `rmse_modelo`,
`mae_persistencia`, `rmse_persistencia`, `mejora_mae_pct`, `cobertura_banda`,
`cobertura_banda_persistencia` y `serie` con
`{ fecha, cierre, media, banda_inf, banda_sup }`.

Invariantes: `banda_inf <= media <= banda_sup`; `mejora_mae_pct` puede ser
negativa (el modelo pierde frente a la persistencia) y se publica tal cual.

## 16 · `16_grafo_correlacion.json` (T11)

Productor: `py/t11_grafo.py`.

Claves: `metodo`, `nodos` (`ticker`, `grado`, `fuerza`, `intermediacion`),
`aristas` (`a`, `b`, `correlacion`), `comunidades`, `resumen`
(`nodos`, `aristas`, `densidad`, `grado_medio`, `hhi_intermediacion`,
`nodo_mas_central`, `top_intermediacion`), `referencia_ingenuas`,
`lectura`.

Invariantes: toda arista une dos tickers del universo; `correlacion >= umbral`
del método; las comunidades son una partición de los nodos con al menos una arista.

## 17 · `17_interpretabilidad.json` (T14)

Productor: `py/t14_interpretabilidad.py`.

Claves: `metodo`, `muestra`, `metricas` (`auc`, `exactitud`,
`exactitud_balanceada`), `coeficientes`
(`caracteristica`, `coeficiente`, `razon_momios`, `importancia_permutacion`,
`importancia_sd`), `referencia_ingenuas` (`siempre_sube`,
`momento_20_positivo`), `lectura`.

Invariantes: `razon_momios = exp(coeficiente)`; la suma de importancias no se
normaliza (puede haber valores negativos, que significan «no ayuda a ordenar»).

## 18 · `18_regla_cuatro_senales.json` (M3)

Productor: `py/m3_integracion.py`.

Claves: `regla`, `texto_mediana`, `filas`
(`ticker`, cuatro votos booleanos, `prob_clasif`, `prob_texto`,
`n_docs_texto`, `confianza_texto`, `votos3`, `votos4`, `rec3`, `rec4`,
`cambia`, `apoyo3`, `apoyo4`), `resumen`, `permutacion`, `lectura`.

Invariantes: `rec3` y `rec4` ∈ {SUBE,BAJA}; `votos4 = votos3 + texto`;
`apoyo4 = votos4` si `rec4=SUBE`, si no `4 - votos4`;
`permutacion.barajadas = 2000`.

## CSV de evidencias

- `noticias_corpus.csv`: corpus de entrada (2 166 filas originales).
- `noticias_unificadas.csv`: corpus con la fuente nueva y la marca `conservado`.
- `evaluacion_sentimiento_551.csv`: 551 mensajes etiquetados con la predicción de
  cada motor y `fecha_utc`.
- `historial_senal_texto.csv`: `fecha`, `ticker`, `prob_texto`, `n_docs`.
- `18_regla_cuatro_senales.csv`: una fila por activo con la regla aplicada.
- `g5_*`: artefactos de la Guía 5 usados como insumo de M4 y trazabilidad.

## Validación

```powershell
python py/ejecutar_t15.py     # regenera todo (requiere red y modelos)
python py/verificar_t15.py    # comprueba contratos sin volver a entrenar
```
