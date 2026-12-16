# {{titulo}}

## Metadatos

| Campo          | Valor                                                       |
| -------------- | ----------------------------------------------------------- |
| Fecha          | {{yyyy-MM-dd}}                                              |
| Issue          | #{{num_issue}}                                              |
| Tipo           | {{feature / bugfix / refactor / docs / chore}}              |
| Rama git       | `{{num_issue}}-{{breve_descripcion}}`                       |
| Fichero        | `plans/{{yyyyMMdd}}-{{num_issue}}-{{breve_descripcion}}.md` |
| Estado         | Pendiente de revisión                                       |
| Autor del plan | {{autor}}                                                   |

## Tarea

{{Descripción clara y breve de lo que hay que hacer, en 2-5 líneas. Para un bug: qué ocurre, qué debería ocurrir y cómo reproducirlo.}}

## Contexto

{{Por qué se hace. Estado actual del código relacionado: ficheros, capas y endpoints implicados (con rutas relativas), convenciones de CLAUDE.md que aplican y documentación de `docs/` relevante.}}

- {{Dato relevante 1}}
- {{Dato relevante 2}}

## Alcance

### Incluido

- {{Qué entra en este plan}}

### Fuera de alcance

- {{Qué NO se va a hacer, para evitar que el plan crezca}}

## Lista de tareas

> Se aplica TDD: cada tarea incluye **su test y su código**, y se cierra con un único commit con ambos (y el plan). Primero se escribe el test y se ve fallar; después, el código mínimo para que pase. Solo las tareas de documentación van sin test. Cada tarea debe poder completarse en 5-10 minutos. Marca cada casilla al terminarla.

- [ ] **T1** — {{Tarea}}
  - Test: {{casos que se prueban: camino feliz, 400, 404...}}
  - Ficheros: `{{fichero de código}}`, `tests/{{fichero de test}}`
- [ ] **T2** — {{Tarea}}
  - Test: {{casos que se prueban}}
  - Ficheros: `{{fichero de código}}`, `tests/{{fichero de test}}`

**Documentación** (sin test)

- [ ] **T3** — {{Tarea de documentación}}
  - Ficheros: `{{fichero}}`

## Criterios de aceptación

> Marca cada casilla cuando se haya comprobado.

- [ ] {{Criterio verificable 1}}
- [ ] {{Criterio verificable 2}}
- [ ] `npm test` pasa sin errores.
- [ ] Se respetan las convenciones de CLAUDE.md (snake_case, sin `;`, `const`, capas).
- [ ] `README.md` actualizado si cambia el contrato de algún endpoint.

## Dudas y decisiones

### Dudas pendientes para el usuario

> El usuario debe responderlas antes de implementar. Escribe la respuesta debajo de cada pregunta.

- [ ] **D1** — {{Pregunta}}
  - Respuesta: _pendiente_

### Decisiones tomadas por el agente

> Decisiones que el agente ha asumido por su cuenta. El usuario puede revocarlas.

- **A1** — {{Decisión}}. _Motivo:_ {{por qué}}.
