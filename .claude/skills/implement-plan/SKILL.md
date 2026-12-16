---
name: implement-plan
description: Implementa un plan de plans/ (generado con plan-feature) tarea a tarea con TDD estricto, en una rama nueva sacada de development, con un commit por tarea y validación final de los criterios de aceptación. Solo se ejecuta cuando el usuario la invoca indicando el plan.
argument-hint: <ruta o nombre del plan en plans/>
disable-model-invocation: true
allowed-tools: Bash(git status:*), Bash(git branch:*), Bash(git show-ref:*), Bash(git rev-parse:*), Bash(git checkout:*), Bash(git switch:*), Bash(git fetch:*), Bash(git log:*), Bash(git diff:*), Bash(git add:*), Bash(git commit:*), Bash(npm test:*), Bash(npx vitest:*), Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion, mcp__slack__slack_post_message
---

# Implementar un plan

Implementa el plan indicado por el usuario siguiendo TDD estricto, con un commit por tarea.

Plan indicado por el usuario: $ARGUMENTS

## Contexto

- Rama actual: !`git branch --show-current 2>/dev/null || echo "el repositorio no está inicializado"`
- Ramas locales: !`git branch --list 2>/dev/null || echo "el repositorio no está inicializado"`
- Estado: !`git status --short 2>/dev/null || echo "el repositorio no está inicializado"`
- Planes disponibles: !`ls plans 2>/dev/null || echo "no hay carpeta plans"`

## 0. Regla de oro: sin plan no se toca nada

- Si `$ARGUMENTS` está vacío o no identifica un único fichero de `plans/`, **no hagas nada**: muestra los planes disponibles, pregunta al usuario cuál implementar con `AskUserQuestion` y espera su respuesta. No crees ramas, no edites ficheros y no ejecutes nada que modifique el repositorio hasta tenerla.
- Acepta la ruta completa (`plans/20261215-12-...md`), el nombre del fichero o un fragmento inequívoco del nombre. Si hay varias coincidencias, pregunta.

## 1. Revisar el plan antes de empezar

1. Lee el plan completo, `CLAUDE.md` y los documentos de `docs/` que mencione el plan.
2. Extrae de los metadatos el **nombre de la rama** (fila `Rama git`). Si no aparece, pregunta al usuario y detente.
3. Revisa «Dudas pendientes para el usuario». Si alguna sigue con `Respuesta: _pendiente_`, enuméralas, pregunta con `AskUserQuestion` y anota cada respuesta en el plan antes de seguir. Una respuesta del usuario manda sobre lo que diga el resto del plan.
4. Si alguna tarea ya está marcada (`- [x]`), se trata de una implementación interrumpida: continúa por la primera tarea sin marcar.

## 2. Preparar la rama

1. **Árbol de trabajo.** Si `git status` muestra cambios ajenos al propio plan, pregunta al usuario qué hacer con ellos (commitearlos antes, dejarlos fuera o cancelar) y no cambies de rama hasta que responda. El fichero del plan sí debe acompañarte a la rama nueva aunque esté sin commitear.
2. **Rama `development`.** Compruébala con `git show-ref --verify --quiet refs/heads/development`.
   - Si no existe en local pero sí en remoto (`git show-ref --verify --quiet refs/remotes/origin/development`), créala desde la remota: `git branch development origin/development`.
   - Si no existe en ningún sitio, créala desde `main` o, si no hay `main`, desde `master`: `git branch development main`. Si no existe ninguna de las dos, avisa al usuario y detente.
3. **Rama de trabajo.** Créala desde `development` y cámbiate a ella: `git checkout -b <rama-del-plan> development`.
   - Si ya existe (implementación retomada), cámbiate a ella con `git checkout <rama-del-plan>` sin recrearla.
   - Si ya estás en ella, no hagas nada.
4. Actualiza el campo `Estado` de los metadatos del plan a `En implementación`.
5. Ejecuta `npm test` una vez para conocer el punto de partida. Si ya hay tests en rojo antes de tocar nada, avisa al usuario y pregunta si continúas.

## 3. Implementar las tareas una a una (TDD estricto)

Recorre la «Lista de tareas» en orden. **Una tarea cada vez; no empieces la siguiente hasta haber hecho el commit de la anterior.**

### Ciclo por tarea

1. **Rojo.** Escribe primero el test (Vitest + Supertest en `tests/`, usando `tests/helpers.js`) con los casos de la sublínea `Test:` de la tarea. Ejecútalo (`npx vitest run tests/<fichero>`) y **comprueba que falla por el motivo esperado** (falta la función, el endpoint devuelve 404, etc.), no por un error de sintaxis o de importación del propio test. No escribas código de producción antes de ver el test en rojo.
2. **Verde.** Escribe el código mínimo para que pase, respetando las capas (`routes` → `middlewares` → `controllers` → `services` → `repositories` / `models`) y las convenciones de `CLAUDE.md`: funciones en `snake_case`, sin `;`, `const` en vez de `var`, API de Express 5 y rutas registradas antes del catch-all `not_found`.
3. **Refactor.** Limpia el código y los tests sin cambiar el comportamiento.
4. **Suite completa.** Ejecuta `npm test`. Todo debe estar en verde antes de seguir; si algo se rompe, arréglalo dentro de esta misma tarea.

### Test y código van en la misma tarea

Cada tarea del plan incluye su test (sublínea `Test:`) y su código (sublínea `Ficheros:`). Implementa los casos de `Test:` en el paso Rojo y no cierres la tarea sin ambos.

- Si un plan antiguo separa una tarea de código y otra solo de test (por ejemplo `T2` código y `T3` test de T2), trátalas como **una sola unidad TDD**: primero el test, luego el código, marca las dos y haz un único commit.
- Las tareas marcadas «(sin test)» (documentación, `.env.example`...) no llevan test: haz el cambio, comprueba que `npm test` sigue en verde e indica en el mensaje del commit que no lleva test.

### Cerrar la tarea

1. Marca en el plan la casilla de la tarea (o tareas) como hecha: `- [ ]` → `- [x]`.
2. Haz el commit con el slash command `commit` (tool `Skill`, skill `commit`). Pásale como argumento una pista con el tipo, el scope y el identificador de la tarea (por ejemplo `feat(vendehumos): T2 añade validación de email`).
   - El commit incluye **el test, el código y el plan**. Si el comando no añade el plan, añádelo tú con `git add <ruta del plan>` antes.
   - **No preguntes al usuario por el mensaje**: en esta skill el usuario ya ha aprobado los mensajes de commit, así que sáltate el paso de confirmación con `AskUserQuestion` del comando `commit` y aplica el resto de sus reglas (Conventional Commits, `git add` selectivo, sin secretos, pie de atribución).
3. Pasa a la siguiente tarea.

### Si te bloqueas

Si una tarea no se puede hacer como dice el plan (contradice el código, falta información o exige una decisión de diseño importante), detente y pregunta al usuario. Si la decisión es menor, tómala, apúntala en «Decisiones tomadas por el agente» del plan con su motivo y sigue. No te saltes tareas ni hagas trabajo fuera del alcance del plan.

## 4. Validar los criterios de aceptación

Cuando todas las tareas estén marcadas:

1. Recorre los «Criterios de aceptación» uno a uno y **compruébalo de verdad** antes de marcarlo:
   - `npm test` en verde: ejecútalo.
   - Comportamiento de endpoints (códigos HTTP, forma del JSON): verifícalo con un test de Supertest existente que lo cubra o con uno nuevo.
   - Convenciones de `CLAUDE.md`: revisa el diff de la rama (`git diff development...HEAD`) buscando `;` sobrantes, `var` y funciones que no estén en `snake_case`.
   - `README.md`: comprueba que documenta el contrato nuevo o modificado.
2. Marca `- [x]` cada criterio según lo validas.
3. Si un criterio falla, corrígelo aplicando el mismo ciclo TDD y haz su commit antes de marcarlo. Si no se puede validar (por ejemplo, depende de algo externo), déjalo sin marcar y explica por qué.
4. Cambia el `Estado` del plan a `Implementado` (o `Implementado con pendientes` si queda algún criterio sin marcar) y haz un último commit del plan con el comando `commit`, de nuevo sin preguntar el mensaje (por ejemplo `docs(plans): valida criterios de aceptación de <rama>`).

## 5. Resumen final

Dale al usuario un resumen breve:

- Rama creada y rama de origen.
- Tareas completadas y número de commits.
- Criterios de aceptación validados y los que hayan quedado pendientes, con el motivo.
- Decisiones que hayas tomado por tu cuenta y cualquier aviso (tests previos en rojo, cambios ajenos, etc.).

## 6. Avisar por Slack

Al terminar la implementación, publica un mensaje en el canal `curso-cc5` con la tool `mcp__slack__slack_post_message` (`channel_id`: `C0CT545TW3T`). El mensaje, en español y breve, incluye: que la implementación ha terminado, el plan y la rama, tareas completadas y commits, y los criterios de aceptación pendientes (si los hay). Si el envío falla, indícalo al usuario en el resumen.

## Restricciones

- No hagas `git push`, ni merges, ni abras pull requests salvo que el usuario lo pida.
- No uses `--no-verify`, `--amend`, `git reset --hard` ni `git push --force`.
- No borres ni reescribas tests que ya existían para que pase la suite; si un test previo choca con el plan, pregunta.
- No modifiques el plan salvo para marcar casillas, actualizar el `Estado`, anotar respuestas a dudas y añadir decisiones del agente.
- Escribe en español los tests, los mensajes de commit y las anotaciones en el plan.
