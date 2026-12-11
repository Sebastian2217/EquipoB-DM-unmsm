# Diagramas UML (Spec W14 G.7.6)

Cinco tipos de diagrama, en PlantUML (`.puml`, la fuente) y PNG (renderizado). Todos usan cuerpos blancos, como el
material de referencia del docente.

| Diagrama | Fuente | Imagen | Qué muestra |
|---|---|---|---|
| Clases (modelo conceptual) | [`../modelo-conceptual/S14_UML_clases.puml`](../modelo-conceptual/S14_UML_clases.puml) | [PNG](../modelo-conceptual/S14_UML_clases.png) | Los 27 conceptos del dominio en 8 paquetes, con atributos, operaciones y relaciones |
| Componentes | [`S14_UML_componentes.puml`](S14_UML_componentes.puml) | [PNG](S14_UML_componentes.png) | Páginas, núcleo, módulos, `js/lib`, workers, accesibilidad, service worker, datos, pipeline y GitHub Actions |
| Secuencia: cambiar de activo y Atrás | [`S14_UML_secuencia_ruta.puml`](S14_UML_secuencia_ruta.puml) | [PNG](S14_UML_secuencia_ruta.png) | `pushState` al cambiar de recurso, `replaceState` al refinar, `popstate`, foco y ruta inválida |
| Secuencia: orden simulada | [`S14_UML_secuencia_orden.puml`](S14_UML_secuencia_orden.puml) | [PNG](S14_UML_secuencia_orden.png) | Validación, diálogo con «SIMULACIÓN», confirmar o cancelar |
| Actividades: recomendación | [`S14_UML_actividades_recomendacion.puml`](S14_UML_actividades_recomendacion.puml) | [PNG](S14_UML_actividades_recomendacion.png) | Señales, regla de 2 de 3, fuerza, perfil y aceptar o descartar con deshacer |
| Casos de uso | [`S14_UML_casos_de_uso.puml`](S14_UML_casos_de_uso.puml) | [PNG](S14_UML_casos_de_uso.png) | Lo que hacen la persona, el docente y el bot de datos, por bloque de la Spec (G.4) |

## Diagramas del T15

| Diagrama | Fuente | Imagen | Qué muestra |
|---|---|---|---|
| M1 · Actividades de noticias (BATD) | [`T15_05_actividades_noticias.puml`](T15_05_actividades_noticias.puml) | [PNG](T15_05_actividades_noticias.png) | Fuente que falla con registro y continuación; decisión «baja confianza»; deduplicación por coseno |
| M2 · Componentes con quinto motor | [`T15_01_componentes.puml`](T15_01_componentes.puml) | [PNG](T15_01_componentes.png) | Navegador, páginas y módulos, `common.js`, locales, ECharts, service worker, GitHub Pages, pipeline Python, quinto motor y registro de validación prospectiva conectado al historial diario |
| M3 · Secuencia de integración | [`T15_06_secuencia_integracion.puml`](T15_06_secuencia_integracion.puml) | [PNG](T15_06_secuencia_integracion.png) | «Registrar instantánea diaria» y el fragmento alt «el validador falla: no se publica» |
| M4 · Clases con quinta cartera | [`T15_02_clases.puml`](T15_02_clases.puml) | [PNG](T15_02_clases.png) | `EIA`, módulo de página, contrato JSON, Cartera, QuintaCartera, ReporteDeClustering, ExportadorDeReporte, Señal, Grafo y Serie |
| Pipeline (apoyo) | [`T15_03_pipeline.puml`](T15_03_pipeline.puml) | [PNG](T15_03_pipeline.png) | M1 → M2 → T9/T10/T11/T14 en paralelo → M4 → M3 y la verificación de contratos |
| Regla de cuatro señales (apoyo) | [`T15_04_regla_senales.puml`](T15_04_regla_senales.puml) | [PNG](T15_04_regla_senales.png) | Los cuatro votos, el empate 2-2, la permutación y la decisión final humana |

Los cuatro diagramas modificados (M1–M4) son los que van en `Proyecto/uml/`
(carpeta de entrega); el pipeline y la regla de cuatro señales quedan como apoyo
en el informe. Se renderizaron con PlantUML 1.2026.10; si se regeneran en local,
el comando es el mismo que abajo.

## Cómo se renderizan

Con `plantuml.jar` 1.2026.10 (release oficial de github.com/plantuml/plantuml) y Java. No hace falta Graphviz: se usa el
motor de diagramación propio de PlantUML (`smetana`).

```powershell
java -jar plantuml.jar -Playout=smetana -tpng -charset UTF-8 docs/uml/*.puml docs/modelo-conceptual/S14_UML_clases.puml
```
