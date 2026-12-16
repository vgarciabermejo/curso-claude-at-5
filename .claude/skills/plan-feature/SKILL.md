---
name: plan-feature
description: Genera un plan de implementación en Markdown (carpeta plans/) para una nueva funcionalidad, un bug u otra tarea. Úsala cuando el usuario pida planificar, diseñar o preparar el trabajo antes de programarlo. No implementa código.
argument-hint: [nº de issue] [descripción de la tarea]
allowed-tools: Bash(date:*), Bash(git branch:*), Bash(git status:*), Bash(git log:*), Read, Glob, Grep, Write, Edit, AskUserQuestion, mcp__slack__slack_post_message
---

# Plan de implementación

Genera un plan de trabajo para la tarea indicada y guárdalo en `plans/`. **Solo planificas: no escribas código de la aplicación, no crees la rama ni hagas commits.**

Petición del usuario: $ARGUMENTS

## Contexto

- Fecha de hoy (`yyyyMMdd`): !`date +%Y%m%d 2>/dev/null || echo "desconocida"`
- Rama actual: !`git branch --show-current 2>/dev/null || echo "el repositorio no está inicializado"`
- Planes existentes: !`ls plans 2>/dev/null || echo "no hay carpeta plans"`

Si la fecha sale como "desconocida", usa la fecha de hoy que figura en el contexto de la sesión.

## Pasos

1. **Entiende la tarea.** Extrae de `$ARGUMENTS` el número de issue y la descripción. Si falta el número de issue o la tarea es ambigua, pregunta al usuario con la tool `AskUserQuestion`. Si el usuario confirma que no hay issue, usa `0` y anótalo como decisión del agente.
2. **Investiga el código antes de planificar.** Lee `CLAUDE.md` y los documentos de `docs/` que apliquen (por ejemplo `docs/api/api-pagination.md` si hay paginación). Localiza con Glob/Grep los ficheros reales implicados (`routes/`, `middlewares/`, `controllers/`, `services/`, `repositories/`, `models/`, `tests/`). El plan debe citar rutas que existan, no inventadas.
3. **Calcula el nombre.** Formato del fichero: `<yyyyMMdd>-<num_issue>-<breve_descripcion>.md`.
   - `<breve_descripcion>`: 2-5 palabras en español, minúsculas, kebab-case, sin tildes, sin `ñ` ni caracteres especiales (ej. `filtro-por-autor`).
   - **Nombre de rama git** = el nombre del fichero sin la fecha y sin `.md`: `<num_issue>-<breve_descripcion>`. Va en los metadatos del plan.
   - Si ya existe un plan con ese nombre, no lo sobrescribas: pregunta al usuario si lo actualiza o crea otro.
4. **Genera el plan** a partir de [assets/template.md](assets/template.md): léelo, sustituye todos los `{{...}}` y elimina los ejemplos de relleno. Crea la carpeta `plans/` en la raíz del proyecto si no existe y guarda el fichero ahí. No dejes ningún `{{...}}` sin sustituir.
5. **Resume al usuario** la ruta del plan, el nombre de rama y las dudas pendientes. Indícale que revise el plan y responda las dudas antes de implementar.
6. **Avisa por Slack.** Cuando el plan esté guardado, publica un mensaje en el canal `curso-cc5` con la tool `mcp__slack__slack_post_message` (`channel_id`: `C0CT545TW3T`). El mensaje, en español y breve, incluye: que el plan está listo, la ruta del fichero, el nombre de la rama y cuántas dudas pendientes hay. Si el envío falla, no repitas el plan: indícalo al usuario en el resumen y termina.

## Reglas de cada sección

- **Metadatos**: fecha, issue, tipo, rama git, fichero, estado y autor (nombre del usuario de git si se conoce; si no, "Claude"). Estado inicial: `Pendiente de revisión`.
- **Tarea**: breve y concreta. En un bug, incluye el comportamiento actual, el esperado y los pasos para reproducirlo.
- **Contexto**: por qué se hace y qué hay hoy en el código, con rutas relativas a los ficheros reales.
- **Alcance**: separa «Incluido» y «Fuera de alcance». Lo dudoso va fuera de alcance y se menciona en las dudas.
- **Lista de tareas**:
  - Todas como checkbox sin marcar (`- [ ]`) y numeradas (`T1`, `T2`...).
  - Cada tarea debe poder hacerse en **5-10 minutos**. Si es mayor, divídela; si es trivial, agrúpala con otra.
  - **TDD: cada tarea incluye su test y su código.** Se implementa escribiendo primero el test y se cierra con un único commit con test + código. Nunca crees tareas que solo sean de test ni tareas de código sin su test.
  - Cada tarea lleva dos sublíneas: `Test:` con los casos concretos que se prueban (Vitest + Supertest en `tests/`: camino feliz, validaciones 400, no encontrado 404 cuando apliquen) y `Ficheros:` con el código **y** el fichero de test.
  - Divide el trabajo en porciones que se puedan probar por sí solas: una función de modelo, un repositorio, un servicio, un endpoint completo (middleware de validación + controlador + ruta, probado con Supertest)... Si un cambio rompe tests existentes (por ejemplo, proteger rutas), adaptar esos tests forma parte de la misma tarea.
  - Las únicas tareas sin test son las de documentación o configuración sin comportamiento que probar (`README.md`, `CLAUDE.md`, `.env.example`). Agrúpalas bajo un encabezado «(sin test)» y no pongas sublínea `Test:`.
  - Respeta la arquitectura de CLAUDE.md: ordena las tareas por capas (`models` → `repositories` → `services` → `controllers` → `middlewares` → `routes`), con un fichero `vendehumo_*.js` por capa y rutas registradas antes del catch-all `not_found` en `app.js`.
  - Si cambia el contrato de un endpoint, añade una tarea para actualizar `README.md`.
  - Cada tarea empieza con un verbo en infinitivo.
  - Recuerda las convenciones: funciones en `snake_case`, sin `;`, `const` en vez de `var`, y API de Express 5.
- **Criterios de aceptación**:
  - Todos como checkbox sin marcar (`- [ ]`) y **verificables** (comportamiento observable, códigos HTTP, forma del JSON), no vagos como «funciona bien».
  - Incluye siempre `npm test` en verde, el cumplimiento de las convenciones de CLAUDE.md y, si aplica, el `README.md` actualizado.
- **Dudas y decisiones**:
  - «Dudas pendientes para el usuario»: preguntas que solo el usuario puede resolver, como checkbox con un hueco `Respuesta: _pendiente_`. Pregúntalas solo si cambian el plan; lo que se pueda resolver con una opción razonable es una decisión.
  - «Decisiones tomadas por el agente»: cada suposición o elección propia (nombre de rama, límites de alcance, formato de errores, número de issue `0`...), con su motivo, para que el usuario pueda revocarla.
  - Si no hay ninguna de un tipo, escribe «Ninguna.».

## Restricciones

- Escribe el plan en español.
- No inventes ficheros, endpoints ni comportamientos: verifica en el código.
- No marques ninguna casilla (`[x]`): el plan nace con todo pendiente.
- No modifiques código de la aplicación, ni `README.md`, ni crees ramas: eso se hace al implementar.
