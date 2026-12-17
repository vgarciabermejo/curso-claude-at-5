---
name: implement-plan
description: Implementa el plan que plan-feature publicó como comentario de una issue de GitHub, usando git worktrees (uno de integración y, si hay varias aplicaciones, uno por subagente en paralelo), con TDD en la API y un commit por tarea, y deja abierta la PR lista para revisar. Sin plan en la issue no implementa nada. Solo se ejecuta cuando el usuario la invoca indicando la issue.
argument-hint: <nº de issue>
disable-model-invocation: true
allowed-tools: Bash(git status:*), Bash(git branch:*), Bash(git show-ref:*), Bash(git rev-parse:*), Bash(git fetch:*), Bash(git log:*), Bash(git diff:*), Bash(git worktree:*), Bash(git merge:*), Bash(git push:*), Bash(git add:*), Bash(git commit:*), Bash(git -C:*), Bash(gh repo view:*), Bash(gh issue view:*), Bash(gh issue list:*), Bash(gh api:*), Bash(gh pr list:*), Bash(gh pr view:*), Bash(gh pr create:*), Bash(npm install:*), Bash(npm test:*), Bash(npm run build:*), Bash(npx vitest:*), Read, Glob, Grep, Write, Edit, Agent, AskUserQuestion, mcp__slack__slack_post_message
---

# Implementar el plan de una issue

Implementa el plan publicado en la issue indicada por el usuario y deja la pull request lista para revisar. El trabajo se hace siempre en **git worktrees**, nunca en el árbol de trabajo principal.

Issue indicada por el usuario: $ARGUMENTS

## Contexto

- Repositorio: !`gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null || echo "gh no disponible o sin repositorio de GitHub"`
- Raíz del repositorio: !`git rev-parse --show-toplevel 2>/dev/null || echo "el repositorio no está inicializado"`
- Rama actual: !`git branch --show-current 2>/dev/null || echo "el repositorio no está inicializado"`
- Worktrees existentes: !`git worktree list 2>/dev/null || echo "el repositorio no está inicializado"`

Si `gh` no está disponible o no está autenticado (`gh auth status`), díselo al usuario y detente.

## 0. Regla de oro: sin issue y sin plan no se toca nada

1. El usuario debe indicar la issue en `$ARGUMENTS` (`12`, `#12` o la URL). Si falta, **no hagas nada**: muestra las abiertas con `gh issue list --state open --limit 30`, pregunta cuál implementar con `AskUserQuestion` y espera. No elijas tú la issue.
2. Busca el plan de la issue. Es el comentario cuyo cuerpo empieza por `<!-- resttek-plan -->`:

   ```bash
   gh api "repos/{owner}/{repo}/issues/<N>/comments" --paginate --jq '.[] | select(.body | startswith("<!-- resttek-plan -->")) | .id'
   ```

   Si hay varios, usa el último (id más alto). Descarga su cuerpo a un fichero temporal **fuera del repositorio**: `gh api "repos/{owner}/{repo}/issues/comments/<id>" --jq .body > <plan-local>`. Esa copia es con la que trabajas; el comentario de la issue es la fuente de verdad.
3. **Si la issue no existe o no tiene plan, no implementes nada**: no crees ramas, ni worktrees, ni ficheros. Dile al usuario que la issue #N no tiene plan y que debe generarlo antes con `/plan-feature <N>`. Termina ahí.
4. Si la issue está cerrada, pregunta al usuario si continúa.

## 1. Revisar el plan antes de empezar

1. Lee el plan completo, la issue (`gh issue view <N>`), `CLAUDE.md` y los documentos de `docs/` que mencione el plan.
2. Extrae de los metadatos la **rama git**, y de «Ejecución por aplicaciones» los grupos, sus paquetes, olas y dependencias. Si falta la rama, pregunta al usuario y detente.
3. Revisa «Dudas pendientes para el usuario». Si alguna sigue con `Respuesta: _pendiente_`, enuméralas, pregunta con `AskUserQuestion` y anota cada respuesta en el plan (ver «Actualizar el plan en la issue»). Una respuesta del usuario manda sobre lo que diga el resto del plan.
4. Si alguna tarea ya está marcada (`- [x]`), es una implementación interrumpida: continúa por las tareas sin marcar y reutiliza la rama y los worktrees que ya existan.
5. **Modo de ejecución.**
   - **Paralelo** si alguna ola tiene dos o más grupos.
   - **Secuencial** en caso contrario (un solo grupo, o una cadena de grupos dependientes): se trabaja en un único worktree.

## 2. Preparar la rama y los worktrees

Los worktrees se crean en `.claude/worktrees/<nombre>` dentro del repositorio: `<raíz>/.claude/worktrees/<nombre>` (con `<raíz>` la «Raíz del repositorio» del contexto). Usa siempre rutas absolutas.

0. **Mantén limpio el `git status`.** Si `.claude/worktrees` no está ignorado (`git check-ignore -q .claude/worktrees`), añade la línea `.claude/worktrees/` a `<raíz>/.git/info/exclude` (exclusión local: no se commitea ni toca `.gitignore`).
1. `git fetch origin` para tener las ramas remotas al día.
2. **Rama base `development`.** Compruébala con `git show-ref --verify --quiet refs/heads/development`.
   - Si no existe en local pero sí en remoto (`refs/remotes/origin/development`), créala con `git branch development origin/development`.
   - Si no existe en ningún sitio, créala desde `main` (o `master`): `git branch development main`. Si no hay ninguna de las dos, avisa al usuario y detente.
3. **Worktree de integración** (`<raíz>/.claude/worktrees/<rama>`), en la rama del plan:
   - Si la rama no existe: `git worktree add -b <rama> <ruta> development`.
   - Si la rama existe y no tiene worktree: `git worktree add <ruta> <rama>`.
   - Si ya tiene worktree (implementación retomada), reutilízalo.
   - En modo secuencial este es el **único** worktree: el trabajo se hace directamente en él.
4. Ejecuta `npm install` en el worktree de integración (un solo install cubre todos los paquetes del monorepo) y, si el plan toca la API, `npm test` para conocer el punto de partida. Si ya hay tests en rojo antes de tocar nada, avisa al usuario y pregunta si continúas.
5. **Worktrees de subagente (solo en modo paralelo)**, uno por grupo de la ola que toque, **creados desde el estado actual de la rama de integración** para que cada ola vea el trabajo de las anteriores:

   ```bash
   git worktree add -b <rama>-<paquete> <raíz>/.claude/worktrees/<rama>-<paquete> <rama>
   ```

   Cada uno necesita su propio `npm install`. Si la rama `<rama>-<paquete>` ya existe, reutilízala.

Reglas para trabajar con worktrees:

- El shell no conserva el directorio entre llamadas: usa `git -C <ruta>` y encadena `cd <ruta> && npm ...` en un mismo comando. Edita ficheros solo con rutas absolutas **dentro del worktree**; un cambio en el árbol principal es un error.
- La skill/comando `commit` lee el estado del árbol principal, no el del worktree: **no lo invoques**. Aplica sus reglas (ver «Commits») haciendo `git -C <ruta> add <ficheros>` y `git -C <ruta> commit`.
- Nunca dos worktrees con la misma rama: git lo impide.

## 3. Implementar las tareas

### Reglas comunes (secuencial y subagentes)

**Una tarea cada vez; no empieces la siguiente hasta haber hecho el commit de la anterior.** Respeta la arquitectura y las convenciones de `CLAUDE.md`.

**Tareas de la API: TDD estricto.**

1. **Rojo.** Escribe primero el test (Vitest, junto al código, con dobles en `mocks/`) con los casos de la sublínea `Test:`. Ejecútalo (`npx vitest run <fichero>` desde `packages/api` del worktree) y **comprueba que falla por el motivo esperado**, no por un error de sintaxis o importación del propio test. No escribas código de producción antes de ver el test en rojo.
2. **Verde.** Escribe el código mínimo para que pase.
3. **Refactor.** Limpia código y tests sin cambiar el comportamiento.
4. **Suite completa.** `npm test` en el worktree. Todo en verde antes de seguir; si algo se rompe, arréglalo dentro de la misma tarea.

Test y código van en la misma tarea y en el mismo commit. Si un plan separa una tarea de código y otra de test, trátalas como una sola unidad TDD.

**Tareas de frontend (sin tests).** Haz el cambio siguiendo el patrón de la app, ejecuta `npm run build -w @resttek/<app>` en el worktree y comprueba lo indicado en `Verificación:`. No añadas tests ni infraestructura de test.

**Tareas de documentación («sin test»).** Haz el cambio, comprueba que lo que ya estaba en verde lo sigue y di en el commit que no lleva test.

**Commits.** Un commit por tarea, con **test + código** (y nada del plan: el plan vive en la issue). Sigue las reglas de `.claude/commands/commit.md` (léelo): Conventional Commits, descripción en español en imperativo y de 72 caracteres como máximo, `scope` con la zona afectada, `git add` selectivo de los ficheros de la tarea, sin secretos, sin `--no-verify` ni `--amend`, y el pie de atribución `Co-Authored-By` de las instrucciones de la sesión. Incluye el ID de la tarea en el mensaje (`feat(api): API-T2 añade validación de email`). **No preguntes al usuario por el mensaje**: en esta skill ya los ha aprobado.

**Si te bloqueas.** Si una tarea no se puede hacer como dice el plan (contradice el código, falta información o exige una decisión de diseño importante), detente y pregunta (un subagente lo reporta al orquestador, que pregunta al usuario). Si la decisión es menor, tómala, apúntala para «Decisiones tomadas por el agente» y sigue. No te saltes tareas ni hagas trabajo fuera del alcance del plan.

### Modo secuencial

Recorre las tareas de la lista en orden, en el worktree de integración, aplicando las reglas comunes. Tras cada commit, marca la tarea en el plan y actualiza el comentario de la issue (ver «Actualizar el plan en la issue»). Pasa al apartado 4.

### Modo paralelo

Procesa las **olas** en orden. Para cada ola:

1. Lanza **un subagente por grupo de la ola, todos en el mismo mensaje** (tool `Agent`, tipo `general-purpose`) para que corran a la vez. Cada subagente recibe en el prompt, porque no ve esta conversación:
   - La issue (número, título, enlace) y una copia de su sección del plan: tareas del grupo (con sus `Test:`/`Verificación:`/`Ficheros:`), «Contexto» y «Contrato entre aplicaciones».
   - La **ruta absoluta de su worktree** y su rama, con la orden de trabajar **solo ahí** y de no tocar el árbol principal ni el worktree de otro.
   - Las reglas comunes de este apartado (TDD en la API, compilación en frontends, un commit por tarea, reglas de commit, `git -C`, un solo comando con `cd` encadenado) y que debe leer `CLAUDE.md`.
   - Que **solo implementa las tareas de su grupo**, sin hacer `git push`, ni merges, ni tocar el comentario del plan, ni ficheros de otros paquetes.
   - Qué debe devolver: tareas completadas con el hash de su commit, tareas bloqueadas con el motivo, decisiones menores que haya tomado y salida resumida de `npm test` / `npm run build`.
2. Espera a que terminen todos. Si alguno devuelve tareas bloqueadas, pregunta al usuario antes de seguir.
3. **Integra** cada rama de subagente en la rama de integración, desde el worktree de integración y de una en una:

   ```bash
   git -C <integración> merge --no-ff <rama>-<paquete> -m "chore: integra <paquete> de <rama>"
   ```

   Añade el pie de atribución al mensaje. Como los grupos tocan paquetes distintos, los conflictos deberían ser raros (`package-lock.json`, `README.md`, `docs/`); resuélvelos en el worktree de integración y, si no son triviales, pregunta al usuario. Nunca `--force` ni `reset --hard`.
4. Ejecuta en el worktree de integración `npm test` (si hay API) y `npm run build -w @resttek/<app>` de cada frontend integrado. Si algo falla, arréglalo en el propio worktree de integración con un commit `fix`.
5. Marca en el plan las tareas confirmadas por los subagentes y actualiza el comentario de la issue.
6. Elimina los worktrees y ramas de esa ola ya integrados (`git worktree remove <ruta>`, `git branch -d <rama>-<paquete>`) y crea los de la ola siguiente desde la rama de integración actualizada.

## Actualizar el plan en la issue

Solo el orquestador (nunca un subagente) edita el plan, para evitar escrituras simultáneas sobre el mismo comentario.

1. Modifica la copia local (`<plan-local>`): `- [ ]` → `- [x]` en las tareas terminadas, `Estado` en los metadatos (`En implementación` al empezar), respuestas a dudas y decisiones del agente.
2. Súbela: `gh api -X PATCH "repos/{owner}/{repo}/issues/comments/<id>" -F body=@<plan-local>`.

Actualízalo después de cada tarea (secuencial) o de cada ola integrada (paralelo). No cambies nada más del plan.

## 4. Validar los criterios de aceptación

Cuando todas las tareas estén marcadas, en el worktree de integración:

1. Recorre los «Criterios de aceptación» uno a uno y **compruébalo de verdad** antes de marcarlo:
   - `npm test` en verde, y `npm run build -w @resttek/<app>` por cada frontend afectado: ejecútalos.
   - Comportamiento de endpoints (códigos HTTP, forma del JSON): verifícalo con un test existente que lo cubra o con uno nuevo.
   - Convenciones de `CLAUDE.md`: revisa el diff (`git -C <integración> diff development...HEAD`).
   - Documentación: comprueba que `README.md`/`docs/` recogen el contrato nuevo o modificado.
2. Marca `- [x]` cada criterio según lo validas.
3. Si un criterio falla, corrígelo con el mismo ciclo (TDD en la API) y su commit antes de marcarlo. Si no se puede validar (depende de algo externo), déjalo sin marcar y explica por qué.
4. Cambia el `Estado` del plan a `Implementado` (o `Implementado con pendientes` si queda algún criterio sin marcar) y actualiza el comentario de la issue.

## 5. Dejar la PR lista para revisar

1. **Comprueba el estado.** `git -C <integración> status` limpio y `git -C <integración> log development..HEAD --oneline` con los commits esperados.
2. **Rama base de la PR.** Es `development`. Si no existe en `origin` (`git show-ref --verify --quiet refs/remotes/origin/development`), pregunta al usuario con `AskUserQuestion` si publica `development` o si la PR apunta a `main`. No publiques `development` sin su respuesta.
3. **Sube la rama de integración**: `git -C <integración> push -u origin <rama>`. Las ramas de subagente no se suben (ya están integradas y se borran).
4. **Revisa si ya hay una PR** de esa rama: `gh pr list --head <rama> --state open`. Si existe, no crees otra: el push ya la ha actualizado; usa esa.
5. **Crea la PR** lista para revisar (no borrador), con un fichero de cuerpo temporal fuera del repo:

   ```bash
   gh pr create --base <base> --head <rama> --title "<tipo>(<scope>): <descripción>" --body-file <cuerpo> --label "<etiquetas de la issue>"
   ```

   - **Título**: Conventional Commits, en español, de 72 caracteres como máximo.
   - **Cuerpo** en español: resumen de lo que cambia y por qué; `Closes #<N>`; enlace al comentario del plan; cambios por aplicación (con sus tareas); cómo probarlo; criterios de aceptación validados y los que hayan quedado pendientes con su motivo; decisiones tomadas por el agente. Termina con la línea de atribución de PR de las instrucciones de la sesión (`🤖 Generated with [Claude Code]...`).
   - **Etiquetas**: las de la issue (`gh issue view <N> --json labels`), que ya existen en el repo.
6. **Limpieza.** Elimina los worktrees de subagente que queden (`git worktree remove`) y sus ramas locales (`git branch -d`). **Deja el worktree de integración**, por si el usuario quiere revisar o ajustar algo, e indícale su ruta y cómo quitarlo (`git worktree remove <ruta>`).

## 6. Resumen final

Dale al usuario un resumen breve:

- Issue, enlace a la PR, rama y rama base.
- Modo usado (secuencial o paralelo), con los grupos y olas.
- Tareas completadas y número de commits.
- Criterios de aceptación validados y los pendientes, con el motivo.
- Ruta del worktree que queda y decisiones que hayas tomado por tu cuenta, además de cualquier aviso (tests previos en rojo, conflictos resueltos...).

## 7. Avisar por Slack

Publica un mensaje en el canal `curso-cc5` con la tool `mcp__slack__slack_post_message` (`channel_id`: `C0CT545TW3T`). El mensaje, en español y breve, incluye: que la implementación de la issue #N ha terminado, el enlace a la PR lista para revisar, tareas completadas y commits, y los criterios pendientes (si los hay). Si el envío falla, indícalo al usuario en el resumen.

## Restricciones

- Sin plan en la issue no se implementa nada (apartado 0).
- Trabaja siempre en worktrees. No cambies de rama ni edites ficheros en el árbol de trabajo principal.
- El único `git push` permitido es el de la rama de integración `<rama>` (y `development` solo si el usuario lo aprueba). No hagas merge de la PR, ni cierres la issue a mano (la cierra `Closes #N` al fusionarse), ni `git push --force`.
- No uses `--no-verify`, `--amend`, `git reset --hard` ni `git push --force`.
- No borres ni reescribas tests que ya existían para que pase la suite; si un test previo choca con el plan, pregunta.
- No modifiques el plan salvo para marcar casillas, actualizar el `Estado`, anotar respuestas a dudas y añadir decisiones del agente.
- Escribe en español los tests, los mensajes de commit, la PR y las anotaciones en el plan.
