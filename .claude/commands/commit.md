---
description: Crea un commit siguiendo la especificación de Conventional Commits
argument-hint: [descripción opcional o pista del tipo/scope]
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git branch:*), Bash(git add:*), Bash(git commit:*), Bash(git rev-parse:*), Bash(echo:*)
---

# Commit con Conventional Commits

Crea un commit de los cambios actuales siguiendo la especificación [Conventional Commits 1.0.0](https://www.conventionalcommits.org/es/v1.0.0/).

Pista del usuario (opcional): $ARGUMENTS

## Contexto

Si alguno de los comandos siguientes falla, su salida será el texto por defecto "el repositorio no está inicializado".

- Estado: !`git status --short 2>/dev/null || echo "el repositorio no está inicializado"`
- Rama actual: !`git branch --show-current 2>/dev/null || echo "el repositorio no está inicializado"`
- Cambios en staging: !`git diff --cached 2>/dev/null || echo "el repositorio no está inicializado"`
- Cambios sin stagear: !`git diff 2>/dev/null || echo "el repositorio no está inicializado"`
- Últimos commits (para seguir el estilo del repo): !`git log --oneline -10 2>/dev/null || echo "el repositorio no está inicializado"`

## Pasos

1. Si el contexto contiene "el repositorio no está inicializado", confirma con `git rev-parse --is-inside-work-tree` (el fallo de `git log` también puede deberse a que aún no hay commits, no a que falte el repositorio). Si realmente no hay repositorio, decide tú qué hacer según el caso:
   - Si el usuario pide expresamente un commit inicial o la creación del repositorio (por ejemplo en `$ARGUMENTS`), ejecuta `git init -b main` y continúa con el commit.
   - En cualquier otro caso, avisa al usuario de que el repositorio no está inicializado, pregunta si quiere que lo inicialices y detente hasta que responda.
2. Analiza los cambios. Si hay cambios en staging, commitea solo esos. Si no hay ninguno, revisa los cambios sin stagear y añade con `git add <ficheros>` únicamente los relacionados con un mismo propósito. Nunca uses `git add -A` ni `git add .` a ciegas.
3. No incluyas ficheros que puedan contener secretos (`.env`, credenciales, claves) ni ficheros excluidos por `.gitignore` (`node_modules/`, `data/`). Si los detectas, avisa al usuario.
4. Si los cambios mezclan propósitos distintos (por ejemplo una feature y un fix no relacionados), propón dividirlos en varios commits y hazlos por separado.
5. Antes de hacer el commit, muestra el mensaje que has preparado al usuario, y preguntale con la tool `askUserQuestion` si le parece bien. Si te dice que no, entonces preparas otro mensaje y le vuelves a preguntar. Cuando acepte el que le muestras, entonces continua con los siguientes pasos.

6. Redacta el mensaje y crea el commit.
7. Muestra el resultado con `git log -1 --stat`. No hagas `git push` salvo que el usuario lo pida.

## Formato del mensaje

```
<tipo>[scope opcional][!]: <descripción>

[cuerpo opcional]

[pie(s) opcional(es)]
```

### Tipos permitidos

| Tipo       | Cuándo usarlo                                                    |
| ---------- | ---------------------------------------------------------------- |
| `feat`     | Nueva funcionalidad (SemVer MINOR)                               |
| `fix`      | Corrección de un bug (SemVer PATCH)                              |
| `docs`     | Solo documentación (README, `docs/`, CLAUDE.md)                  |
| `style`    | Formato que no afecta al significado (espacios, comas)           |
| `refactor` | Cambio de código que ni corrige un bug ni añade funcionalidad    |
| `perf`     | Mejora de rendimiento                                            |
| `test`     | Añadir o corregir tests                                          |
| `build`    | Sistema de build o dependencias (`package.json`, `npm install`)  |
| `ci`       | Configuración de integración continua                            |
| `chore`    | Tareas de mantenimiento que no tocan código de la app            |
| `revert`   | Revierte un commit anterior                                      |

### Reglas

- Descripción en español, en imperativo y minúscula inicial, sin punto final, de 72 caracteres como máximo (incluyendo el prefijo). Ejemplo: `feat(vendehumos): añade filtro por categoría`.
- `scope` opcional, en minúsculas y entre paréntesis, con la zona afectada: una entidad (`vendehumos`), una capa (`routes`, `middlewares`, `controllers`, `services`, `repositories`, `models`) o `db`, `docs`, `deps`. Omítelo si el cambio es transversal.
- El cuerpo, si hace falta, va separado por una línea en blanco y explica el **qué y el porqué**, no el cómo. Líneas de 100 caracteres como máximo.
- Cambios incompatibles (breaking changes): añade `!` tras el tipo/scope (`feat(api)!: ...`) y/o un pie `BREAKING CHANGE: <descripción>`. Por ejemplo, un cambio en el contrato de un endpoint que obligue a actualizar el `README.md`.
- Pies en formato `Token: valor` (por ejemplo `Refs: #123`, `Closes: #45`).
- Si el usuario ha dado una pista en `$ARGUMENTS`, úsala para elegir tipo, scope o descripción, pero verifica que concuerde con el diff real.
- Un commit = un tipo. Si dudas entre dos tipos, es señal de que hay que dividir el commit.

### Pie de atribución

Termina siempre el mensaje con la línea de atribución indicada en las instrucciones de la sesión (`Co-Authored-By: ...`), separada del resto por una línea en blanco.

## Cómo crear el commit

Pasa el mensaje con un heredoc para respetar los saltos de línea:

```bash
git commit -m "$(cat <<'EOF'
feat(vendehumos): añade filtro por categoría

Permite filtrar el listado por `categoria` manteniendo la paginación.

Co-Authored-By: ...
EOF
)"
```

## Restricciones

- No uses `--no-verify`, `--amend` ni `git push --force`, ni modifiques la configuración de git.
- Si un hook de pre-commit falla, corrige la causa y crea un commit nuevo; no lo saltes.
- Si no hay cambios que commitear, dilo y no crees un commit vacío.
