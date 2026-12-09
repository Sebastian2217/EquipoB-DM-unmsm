# Declaración de uso de IA (Spec W14 G.7.9)

**Proyecto:** Ernesto Investing AI · IHC 2026-II · FISI-UNMSM · Equipo A.
**Alcance:** todo el proyecto, con detalle de la versión final (Semana 14, desde el commit de partida `5619db6`).

## Qué herramientas se usaron

| Herramienta | Modelo | Periodo | Para qué |
|---|---|---|---|
| Claude (claude.ai) con el conector de Figma | Claude Opus 5.5 | 16-nov | Mockups de Figma Make (sin generación de la IA de Make) |
| Claude Code | Claude Fable 5.2 | 16-nov | Plan, contrato de datos y primeros módulos |
| Claude Code | Claude Opus 5.5 | desde el 17-nov | Sitio (HTML, CSS y JavaScript), accesibilidad, internacionalización, pruebas, documentación y, en la Semana 14, toda la versión final |
| Codex | GPT-6 Astra | hasta el 17-nov | Pipeline de datos reales, pruebas E2E y de accesibilidad, CI y auditoría P08 (D-24: desde entonces no participa) |

## Qué hizo la IA en la Semana 14

Claude Code (Opus 5.5) planificó y ejecutó, por bloques y con un PR cada uno, lo que pide la Spec W14:

- **Medición (T-120 y T-121):** `tools/medir_web.mjs`, que replica la auditoría del docente, y la corrección del CLS de 0,68 / 0,76 a 0.
- **Comportamiento web (T-122):** estado en la URL, historial, rutas inválidas, «Copiar enlace» y `404.html`.
- **Alcance funcional (T-123 y T-124):** edición y deshacer, «SIMULACIÓN» visible, «Dónde se guardan tus datos» y el bloque Recomendaciones.
- **Aceleradores (T-125), modelo conceptual y glosario (T-126) y PWA (T-127).**
- **Entregables (T-128):** diagramas UML, notebook, CSV, documento final, checklist y esta declaración.
- **Traducciones** de los textos nuevos a 12 idiomas, generadas por la IA.

## Qué decidió y revisó el equipo (personas)

- **Josué (coordinación):** aprobó el plan de la versión final y tomó las decisiones de D-27:
  - no hacer pruebas con personas, y declararlo;
  - cumplir la G.5.4: no secuestrar atajos del navegador;
  - que la IA genere todos los entregables menos el video.
  Aprobó también el límite de 30 minutos de la CI.
- **Revisión:** el equipo revisa los PR antes de fusionarlos. Ninguno se fusionó sin la CI en verde: pruebas unitarias, búsqueda de secretos y E2E con axe.
- **Lo que queda a cargo del equipo:** el video de 3 minutos (G.7, entregable 8) y la sustentación.

## Cómo se verificó lo que hizo la IA

- **Pruebas automáticas en cada PR:** más de 330 pruebas unitarias, y E2E con Playwright y axe a 1280 y 390 px en tema claro y oscuro.
- **Mediciones de laboratorio** con el método del docente: 3 repeticiones, mediana, mismo equipo y red.
- **Revisión en el navegador** de cada cambio visible, incluidos 360 px, RTL y sin conexión.
- **Rotulado de evidencia:** todo lo que generó un robot lleva `PRUEBA_TECNICA_BOT`.

## Límites que se declaran

- **No hubo pruebas con personas:** la columna del modelo mental de Norman dice «sin evidencia» ([`docs/pruebas-personas.md`](../pruebas-personas.md)).
- **Traducciones sin revisión de hablantes nativos:** las de los 12 idiomas son de IA y no las revisó ningún hablante nativo. qu-PE es un borrador.
- **Sin cifras inventadas:** ninguna cifra se escribió a mano. Todo se lee de los JSON del curso o de la publicación real, o se deriva y se declara.
- **Recomendaciones:** son educativas y **no son asesoría de inversión**.

## Dónde están los prompts

- **Prompts literales:** [`PROMPTS_USADOS.md`](../../PROMPTS_USADOS.md), compilado con `node tools/compilar_prompts.mjs`.
- **Prompts por herramienta:** [`docs/ia/prompts/`](prompts/).
- **Decisiones:** [`docs/ia/DECISIONES.md`](DECISIONES.md).
- **Bitácora entre herramientas:** [`docs/ia/BITACORA.md`](BITACORA.md).
- **Coautoría en git:** cada commit asistido lleva `Co-Authored-By`.
