<!-- resttek-plan -->
# Plan: {{titulo de la issue}}

## Metadatos

| Campo                | Valor                                                                    |
| -------------------- | ------------------------------------------------------------------------ |
| Fecha                | {{yyyy-MM-dd}}                                                           |
| Issue                | #{{num_issue}}                                                           |
| Tipo                 | {{feature / bugfix / refactor / docs / chore}}                           |
| Rama git             | `{{num_issue}}-{{breve_descripcion}}`                                    |
| Aplicaciones         | {{api, web-admin, web-empleados, web-clientes, web-shared: las afectadas}} |
| Estado               | Pendiente de revisión                                                    |
| Autor del plan       | {{autor}}                                                                |

## Tarea

{{Descripción clara y breve de lo que hay que hacer, en 2-5 líneas, basada en la issue. Para un bug: qué ocurre, qué debería ocurrir y cómo reproducirlo.}}

## Contexto

{{Por qué se hace. Estado actual del código relacionado: ficheros, capas y endpoints implicados (con rutas relativas), convenciones de CLAUDE.md que aplican y documentación de `docs/` relevante.}}

- {{Dato relevante 1}}
- {{Dato relevante 2}}

## Alcance

### Incluido

- {{Qué entra en este plan}}

### Fuera de alcance

- {{Qué NO se va a hacer, para evitar que el plan crezca}}

## Ejecución por aplicaciones

> Las tareas están agrupadas por aplicación. Al implementar, cada grupo puede asignarse a un subagente con su propio worktree. Los grupos de una misma «ola» no dependen entre sí y se ejecutan en paralelo; una ola no empieza hasta que la anterior está integrada.

| Grupo (prefijo)   | Paquete               | Rama del subagente                                | Ola       | Depende de        |
| ----------------- | --------------------- | ------------------------------------------------- | --------- | ----------------- |
| {{API}}           | `packages/{{paquete}}` | `{{rama git}}-{{paquete}}`                        | {{1}}     | {{— o grupo}}     |
| {{ADMIN}}         | `packages/{{paquete}}` | `{{rama git}}-{{paquete}}`                        | {{1}}     | {{— o grupo}}     |

### Contrato entre aplicaciones

> Lo que deben respetar a la vez la API y los frontends para poder trabajar en paralelo: método y ruta de los endpoints, cuerpo de la petición, forma del JSON de respuesta, códigos de error. Si el plan afecta a una sola aplicación, escribe «No aplica.».

{{Contrato}}

## Lista de tareas

> Los IDs llevan el prefijo del grupo (`API-T1`, `ADMIN-T1`...). Cada tarea debe poder completarse en 5-10 minutos y se cierra con **un único commit**. En la API se aplica TDD: cada tarea incluye **su test y su código** (primero el test en rojo, después el código mínimo). Los frontends no tienen tests: sus tareas se verifican con la compilación (`npm run build -w @resttek/<app>`) y la comprobación indicada. La casilla se marca al terminar la tarea.

### API (`packages/api`)

- [ ] **API-T1** — {{Tarea}}
  - Test: {{casos que se prueban: camino feliz, 400, 404...}}
  - Ficheros: `{{fichero de código}}`, `{{fichero .test.ts}}`
- [ ] **API-T2** — {{Tarea}}
  - Test: {{casos que se prueban}}
  - Ficheros: `{{fichero de código}}`, `{{fichero .test.ts}}`

### Web admin (`packages/web-admin`)

- [ ] **ADMIN-T1** — {{Tarea}}
  - Verificación: {{compilación + comportamiento observable en la pantalla}}
  - Ficheros: `{{fichero}}`

### Documentación (sin test)

- [ ] **DOC-T1** — {{Tarea de documentación o configuración}}
  - Ficheros: `{{fichero}}`

## Criterios de aceptación

> Se marca cada casilla cuando se ha comprobado.

- [ ] {{Criterio verificable 1}}
- [ ] {{Criterio verificable 2}}
- [ ] `npm test` pasa sin errores (si el plan toca la API).
- [ ] `npm run build -w @resttek/{{app}}` compila sin errores en cada frontend afectado.
- [ ] Se respetan las convenciones de CLAUDE.md (capas, alias con extensión `.js`, patrón Service → Store → componente...).
- [ ] `README.md` / `docs/` actualizados si cambia el contrato de algún endpoint.

## Dudas y decisiones

### Dudas pendientes para el usuario

> El usuario debe responderlas antes de implementar. Escribe la respuesta debajo de cada pregunta.

- [ ] **D1** — {{Pregunta}}
  - Respuesta: _pendiente_

### Decisiones tomadas por el agente

> Decisiones que el agente ha asumido por su cuenta. El usuario puede revocarlas.

- **A1** — {{Decisión}}. _Motivo:_ {{por qué}}.
