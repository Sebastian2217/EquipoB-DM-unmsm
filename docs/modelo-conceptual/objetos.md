# Tabla de objetos del modelo conceptual (Spec W14 G.5.1)

Cada objeto es un concepto que la persona ve en la interfaz, con el rótulo del [glosario](glosario.md). El diagrama de clases está en [`S14_UML_clases.puml`](S14_UML_clases.puml). La misma tabla, en CSV: [`S14_objetos.csv`](S14_objetos.csv).

| Concepto (rótulo) | Atributos | Operaciones | Relaciones | Dónde se ve | Fuente de datos |
|---|---|---|---|---|---|
| **Modo de datos** | nombre (profesor o real), fecha de corte, disponible | elegir | publica uno o más cortes; decide de qué archivos se leen todos los demás objetos | Barra superior (Datos: Profesor / Reales); aviso de cada página | data/ o data_real/ (meta.json); eia_modo |
| **Corte** | fecha | elegir | pertenece a un modo de datos; fija con qué datos se entrenaron los modelos | Clasificación, Regresión, Portafolios (selector en Modo real) | data_real/cortes/; eia_corte |
| **Activo** | ticker, nombre, grupo, último precio, variación de 1 sesión y de 1 mes, volatilidad anual, beta frente a SPY | ver detalle, comparar | tiene velas y una serie de precios; recibe predicciones SUBE/BAJA y un pronóstico; está en la watchlist, en alertas, posiciones, órdenes y recomendaciones | Dashboard, Detalle de activo, Comparador, buscador | 01, 02, 03, 04 y 10 |
| **Vela** | fecha (sesión), apertura, máximo, mínimo, cierre, volumen | — | parte de un activo | Dashboard y Detalle de activo (gráfico de velas y volumen, con tabla alternativa) | 03_ohlcv_sintetico_120d.json |
| **Serie de precios** | fechas (sesiones), cierres | rango (sesiones o fechas) | de un activo; base de la tendencia del mes y del backtesting | Dashboard, Comparador (base 100) | 02_precios_sinteticos_504d.json |
| **Modelo clasificador** | nombre, familia (ML o DL), exactitud, AUC | matriz de confusión | produce una predicción SUBE/BAJA por activo | Clasificación (métricas, ficha del modelo) | 05_clasificadores_binarios.json |
| **Predicción SUBE/BAJA** | probabilidad de SUBE, señal (solo SUBE o BAJA) | — | de un modelo para un activo; se resume en el consenso | Clasificación (mapa de calor) | 05 |
| **Consenso** | votos SUBE, votos BAJA, probabilidad media, señal, confianza | — | resume las 18 predicciones de un activo; es la primera señal de la recomendación | Clasificación, Detalle de activo, Recomendaciones | 05 |
| **Modelo regresor** | nombre, familia, MAE, RMSE | — | forma el ensamble del pronóstico | Regresión (métricas) | 06_regresores_precio_30d.json |
| **Pronóstico de regresión** | horizonte de 30 sesiones, mediana, banda p10–p90, retorno proyectado | — | de un activo; su mediana frente al precio es la segunda señal de la recomendación | Regresión, Detalle de activo, Recomendaciones | 06 |
| **Recomendación** | dirección (SUBE o BAJA), fuerza, estado (pendiente, aceptada, descartada), corte | aceptar, descartar, deshacer | sobre un activo; reúne 2 o 3 señales; el perfil de riesgo solo agrega un aviso; aceptar agrega el activo a la watchlist | Recomendaciones | 05, 06 y 10; eia_reco |
| **Señal** | tipo (clasificadores, regresión o tendencia del mes), dirección | — | parte de una recomendación | Recomendaciones (lista de señales a favor y en contra) | 05, 06 y 10 |
| **Perfil de riesgo** | nivel (Conservador, Moderado o Agresivo), puntos | umbral de volatilidad | de la persona; orienta hacia un portafolio y advierte en recomendaciones | Perfil, Recomendaciones | eia_perfil |
| **Watchlist** | activos en el orden que elige la persona | agregar, quitar, mover, deshacer | agrupa activos; la usan las alertas y los filtros «solo watchlist» | Watchlist, estrella en tablas, menú contextual | 11 (inicial); eia_watch |
| **Alerta** | activo, tipo, umbral, activa, creada (instante) | editar, borrar, deshacer, comprobar si está disparada | vigila un activo; al dispararse crea una notificación | Watchlist (tabla de alertas) | 11 (iniciales); eia_alertas / eia_alertas_real |
| **Notificación** | tipo (alerta, orden, lote), fecha, leída | borrar, deshacer, marcar como leída | nace de una alerta o de una orden | Campana de la barra superior | eia_notif / eia_notif_real |
| **Cartera** | pesos por activo, retorno esperado, volatilidad, CVaR 95 | — | reparto del dinero entre activos (punto del frente o de la curva) | Optimizador | 07_optimizador_markowitz_nsga.json |
| **Portafolio** | nivel de riesgo, origen (NSGA-II), pesos | excluir activo, llevar a Trading | es una cartera; se prueba en el backtesting | Portafolios | 08_portafolios_3_niveles_riesgo.json |
| **Backtest** | curva de capital, retorno total, CAGR, Sharpe, máxima caída | rebalancear (mensual) | de un portafolio, frente a las referencias | Backtesting | 09_backtesting_portafolios.json |
| **Referencia** | nombre (SPY, QQQ, EPU, 1/N) | — | contra la que se compara un backtest | Backtesting | 09 |
| **Cartera simulada** | efectivo, posiciones | ejecutar orden, reiniciar | tiene posiciones y un historial de órdenes; recibe un portafolio con «Llevar a Trading» | Trading, Perfil, Leaderboard | 11 (demo); eia_port / eia_port_real |
| **Posición** | activo, cantidad, costo medio | — | parte de la cartera simulada | Trading (tabla de posiciones) | eia_port |
| **Orden simulada** | fecha (instante), lado (compra o venta), cantidad, precio | confirmar | cambia la cartera simulada; queda en el historial | Trading (confirmación), Historial de órdenes | eia_ordenes / eia_ordenes_real |
| **Perfil** | alias | — | de la persona; tiene un perfil de riesgo y preferencias | Perfil, menú de la cuenta | eia_perfil |
| **Preferencias** | idioma, tema, zona horaria, accesibilidad, atajos de una tecla | — | de la persona; se aplican en todas las páginas | Configuración, centro de accesibilidad | eia_lang, eia_theme, eia_zona, eia_a11y, eia_atajos |
| **Almacén local** | lugar (este navegador), claves eia_*, tamaño | exportar, importar, borrar | guarda watchlist, alertas, cartera simulada, órdenes, notificaciones, recomendaciones, perfil y preferencias | Perfil y Configuración («Dónde se guardan tus datos») | localStorage |
| **Vista** | página, recurso (activo, nivel o lista), filtros | copiar enlace | su estado vive en la URL: se puede recargar, guardar y compartir | Todas las páginas con estado (botón «Copiar enlace») | URL (?t=, ?nivel=, ?activos=, ?estado=…) |

Los números de archivo (01 a 13) son los JSON del contrato de datos (`docs/CONTRATO_DATOS.md`); `eia_*` son las claves que se guardan en este navegador.
