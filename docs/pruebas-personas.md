# Pruebas con personas: declaración (Spec W14 G.7.4)

**En la Semana 14 el Equipo B no hizo pruebas con personas.** Lo decidió Josué el 29-nov-2026 (D-27 en
`docs/ia/DECISIONES.md`) al aprobar el plan de la versión final.

Consecuencias, declaradas donde corresponde:

- **Matriz de Norman** ([`docs/modelo-conceptual/norman.md`](modelo-conceptual/norman.md)): la columna del modelo mental
  dice «sin evidencia» en los cinco conceptos. La Spec exige al menos tres personas reales con consentimiento para llenarla;
  no se inventaron respuestas.
- **Mediciones:** todo lo que hay en `docs/rendimiento/` y `docs/web/` lo generó un robot en un navegador y está rotulado
  `PRUEBA_TECNICA_BOT`. Son pruebas técnicas de laboratorio, no de uso.
- **Accesibilidad:** axe, la navegación con teclado y la lectura con lector de pantalla se comprobaron de forma
  automática y por el equipo de desarrollo; no hubo sesiones con personas con discapacidad.
- **Traducciones:** sin revisión de hablantes nativos (Spec W13 G.10.4); qu-PE es un borrador.

## Si se hacen después (protocolo sugerido)

1. Al menos tres personas, mayores de edad, con consentimiento informado por escrito; sin datos personales en el
   repositorio (código de participante P1, P2, P3…).
2. Tareas, una por concepto de la matriz:
   - explicar qué es un «activo» al ver el Dashboard;
   - decir qué significa ▲ SUBE en Clasificación y qué tan confiable le parece;
   - crear y luego editar una alerta;
   - hacer una orden simulada y decir si cree que movió dinero real;
   - aceptar o descartar una recomendación y explicar por qué.
3. Anotar, con sus palabras, el modelo mental de cada concepto y compararlo con el modelo de diseño.
4. Guardar las respuestas anonimizadas en `docs/pruebas-personas.csv` (participante, concepto, explicación, éxito en la
   tarea, observación) y actualizar la columna de la matriz de Norman.
