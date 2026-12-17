---
name: plan-feature
description: Genera el plan de implementación de una issue de GitHub (leída con gh) y lo publica como comentario de esa issue. Agrupa las tareas por aplicación para poder implementarlas en paralelo. Úsala cuando el usuario indique una issue y pida planificar, diseñar o preparar el trabajo antes de programarlo. No implementa código.
argument-hint: <nº de issue> [contexto adicional]
allowed-tools: Bash(date:*), Bash(git branch:*), Bash(git status:*), Bash(git log:*), Bash(gh repo view:*), Bash(gh issue view:*), Bash(gh issue list:*), Bash(gh issue comment:*), Bash(gh api:*), Read, Glob, Grep, Write, Edit, AskUserQuestion, mcp__slack__slack_post_message
---

# Plan de implementación

Lee la issue de GitHub indicada por el usuario, genera el plan de trabajo y **publícalo como comentario de la issue**. **Solo planificas: no escribas código de la aplicación, no crees ramas ni worktrees y no hagas commits.**

Petición del usuario: $ARGUMENTS

## Contexto

- Fecha de hoy (`yyyy-MM-dd`): !`date +%Y-%m-%d 2>/dev/null || echo "desconocida"`
- Repositorio: !`gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null || echo "gh no disponible o sin repositorio de GitHub"`
- Rama actual: !`git branch --show-current 2>/dev/null || echo "el repositorio no está inicializado"`

Si la fecha sale como "desconocida", usa la fecha de hoy que figura en el contexto de la sesión. Si `gh` no está disponible o no está autenticado (`gh auth status`), díselo al usuario y detente.

## Pasos

1. **Identifica la issue.** El usuario tiene que indicarla en `$ARGUMENTS` (`12`, `#12` o la URL de la issue). El resto del texto es contexto adicional.
   - Si no hay número, **no elijas tú una issue**: muestra las abiertas con `gh issue list --state open --limit 30` y pregunta cuál planificar con `AskUserQuestion`.
2. **Lee la issue.** `gh issue view <N> --json number,title,body,labels,state,url,comments`.
   - Si no existe o `gh` falla, díselo al usuario y detente.
   - Si está cerrada, pregunta si se planifica igualmente.
   - Lee también los comentarios: pueden contener aclaraciones y, a veces, un plan anterior (ver paso 7).
3. **Investiga el código antes de planificar.** Lee `CLAUDE.md` y los documentos de `docs/` que apliquen. Localiza con Glob/Grep los ficheros reales implicados. El plan debe citar rutas que existan, no inventadas.
4. **Decide las aplicaciones afectadas.** Parte de las etiquetas `proyecto:*` de la issue (`proyecto:api` → `packages/api`, `proyecto:web-admin`, `proyecto:web-empleados`, `proyecto:web-clientes`) y contrástalas con el código. Un cambio en `packages/web-shared` afecta a todos los frontends que lo consumen. Si la etiqueta y el código no concuerdan, manda el código y anótalo en «Decisiones».
5. **Calcula el nombre de la rama.** Formato: `<num_issue>-<breve_descripcion>`.
   - `<breve_descripcion>`: 2-5 palabras en español, minúsculas, kebab-case, sin tildes, sin `ñ` ni caracteres especiales (ej. `filtro-por-autor`).
   - Va en los metadatos del plan. La rama de cada subagente será `<rama>-<paquete>` (ej. `12-filtro-por-autor-api`).
6. **Genera el plan** a partir de [assets/template.md](assets/template.md): léelo, sustituye todos los `{{...}}` y elimina los ejemplos de relleno y los grupos que no apliquen. Guárdalo en un fichero temporal **fuera del repositorio** (por ejemplo, el directorio scratchpad de la sesión): el plan vive en la issue, no en el repo. No dejes ningún `{{...}}` sin sustituir. La primera línea del plan debe ser `<!-- resttek-plan -->`: es la marca con la que `implement-plan` lo encuentra.
7. **Publícalo en la issue.** Busca antes si ya hay un plan:

   ```bash
   gh api "repos/{owner}/{repo}/issues/<N>/comments" --paginate --jq '.[] | select(.body | startswith("<!-- resttek-plan -->")) | .id'
   ```

   - Si no hay ninguno: `gh issue comment <N> --body-file <fichero-temporal>`. El comando imprime la URL del comentario.
   - Si ya existe, **no lo sobrescribas sin preguntar**: pregunta con `AskUserQuestion` si se actualiza (`gh api -X PATCH "repos/{owner}/{repo}/issues/comments/<id>" -F body=@<fichero-temporal>`) o se añade uno nuevo. Con varios planes, `implement-plan` usa el último.
8. **Resume al usuario** la issue, el enlace al comentario, el nombre de rama, las aplicaciones afectadas, cómo se repartirán en paralelo y las dudas pendientes. Indícale que revise el plan en la issue y responda las dudas antes de implementar.
9. **Avisa por Slack.** Publica un mensaje en el canal `curso-cc5` con la tool `mcp__slack__slack_post_message` (`channel_id`: `C0CT545TW3T`). El mensaje, en español y breve, incluye: que el plan de la issue #N está listo, el enlace al comentario, las aplicaciones afectadas y cuántas dudas pendientes hay. Si el envío falla, no repitas el plan: indícalo al usuario en el resumen y termina.

## Reglas de cada sección

- **Metadatos**: fecha, issue, tipo, rama git, aplicaciones, estado y autor (nombre del usuario de git si se conoce; si no, "Claude"). Estado inicial: `Pendiente de revisión`.
- **Tarea**: breve y concreta, basada en la issue. En un bug, incluye el comportamiento actual, el esperado y los pasos para reproducirlo.
- **Contexto**: por qué se hace y qué hay hoy en el código, con rutas relativas a los ficheros reales.
- **Alcance**: separa «Incluido» y «Fuera de alcance». Lo dudoso va fuera de alcance y se menciona en las dudas.
- **Ejecución por aplicaciones**:
  - Una fila por grupo de tareas, con un grupo por aplicación afectada: `API`, `ADMIN`, `EMP` (web-empleados), `CLI` (web-clientes) y `SHARED` (web-shared). El paquete de la fila es el nombre de la carpeta en `packages/`.
  - **Ola**: los grupos que no dependen entre sí comparten ola y se implementan en paralelo. Un grupo que necesita código de otro va en una ola posterior (por ejemplo, `web-shared` antes que los frontends que usan lo que se añada; un frontend que solo necesita un endpoint nuevo **no** depende de la API si el contrato está bien definido).
  - **Contrato entre aplicaciones**: es lo que permite el paralelismo. Define con precisión endpoints, cuerpos, JSON de respuesta y errores, para que API y frontends puedan trabajar a la vez contra el mismo contrato. Si solo hay una aplicación, «No aplica.».
  - Si el plan afecta a una sola aplicación, deja una única fila: se implementará sin subagentes.
- **Lista de tareas**:
  - Agrupadas por aplicación bajo un encabezado `###` por grupo, con IDs con prefijo (`API-T1`, `ADMIN-T1`, `EMP-T1`, `CLI-T1`, `SHARED-T1`, `DOC-T1`). Un grupo no debe tocar ficheros de otro: así los subagentes no pisan los mismos ficheros.
  - Todas como checkbox sin marcar (`- [ ]`). Cada tarea empieza con un verbo en infinitivo y debe poder hacerse en **5-10 minutos**: si es mayor, divídela; si es trivial, agrúpala con otra.
  - **API: TDD, cada tarea incluye su test y su código.** Se implementa escribiendo primero el test y se cierra con un único commit con test + código. Nunca crees tareas que solo sean de test ni tareas de código sin su test. Cada tarea lleva `Test:` con los casos concretos (Vitest: camino feliz, validaciones 400, no encontrado 404 cuando apliquen; los tests unitarios van junto al código y los dobles en `mocks/`) y `Ficheros:` con el código **y** el fichero de test. Si un cambio rompe tests existentes, adaptarlos forma parte de la misma tarea.
  - **Frontends (sin tests): cada tarea lleva `Verificación:` en lugar de `Test:`**, con lo que se comprueba (compilación con `npm run build -w @resttek/<app>` y el comportamiento observable) y `Ficheros:`. No inventes tests de frontend.
  - Divide el trabajo en porciones que se puedan comprobar por sí solas: una función de modelo, un repositorio, un servicio, un endpoint completo; o un servicio HTTP, un store, un componente.
  - Respeta la arquitectura de CLAUDE.md. API: hexagonal en `contexts/employee/`, por capas (`models` → `repositories` → `services` → `controllers` → `routes`) en el resto, con composición en el fichero de rutas, imports con alias y extensión `.js`, y errores «not found» registrados en el `errorHandler`. Frontends: Service → Store → componente en `web-admin`/`web-empleados`; en `web-clientes`, servicios en `core/` con `subscribe()` en el componente. Una tarea en `web-shared` obliga a reiniciar el dev server de los frontends.
  - Los estilos comunes hay que replicarlos en las tres `src/styles.css` (cada app tiene la suya): una tarea por app.
  - Las únicas tareas sin test ni verificación de comportamiento son las de documentación o configuración (`README.md`, `CLAUDE.md`, `docs/`). Agrúpalas en «Documentación (sin test)» con ID `DOC-T<n>`.
  - Si cambia el contrato de un endpoint, añade una tarea para actualizar `README.md`/`docs/`.
- **Criterios de aceptación**:
  - Todos como checkbox sin marcar (`- [ ]`) y **verificables** (comportamiento observable, códigos HTTP, forma del JSON), no vagos como «funciona bien».
  - Incluye siempre `npm test` en verde si se toca la API, la compilación de cada frontend afectado, el cumplimiento de las convenciones de CLAUDE.md y, si aplica, la documentación actualizada.
- **Dudas y decisiones**:
  - «Dudas pendientes para el usuario»: preguntas que solo el usuario puede resolver, como checkbox con un hueco `Respuesta: _pendiente_`. Pregúntalas solo si cambian el plan; lo que se pueda resolver con una opción razonable es una decisión.
  - «Decisiones tomadas por el agente»: cada suposición o elección propia (nombre de rama, límites de alcance, reparto en olas, formato de errores...), con su motivo, para que el usuario pueda revocarla.
  - Si no hay ninguna de un tipo, escribe «Ninguna.».

## Restricciones

- Escribe el plan en español.
- No inventes ficheros, endpoints ni comportamientos: verifica en el código.
- No marques ninguna casilla (`[x]`): el plan nace con todo pendiente.
- No modifiques código de la aplicación, ni `README.md`, ni crees ramas ni worktrees: eso se hace al implementar.
- No guardes el plan en el repositorio ni lo commitees: la fuente de verdad es el comentario de la issue.
- No edites ni cierres la issue ni sus etiquetas; solo añades (o, con permiso, actualizas) el comentario del plan.
