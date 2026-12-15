---
description: Crea un commit siguiendo la especificación Conventional Commits
argument-hint: "[pista opcional sobre tipo, scope o contenido del commit]"
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git branch:*), Bash(git add:*), Bash(git commit:*), Bash(git rev-parse:*), Bash(echo:*)
---

# Commit con Conventional Commits

Crea **un commit** de los cambios actuales siguiendo [Conventional Commits 1.0.0](https://www.conventionalcommits.org/es/v1.0.0/).

## Contexto actual

- Estado: !`git status --short || echo "el repositorio no está inicializado"`
- Rama: !`git branch --show-current || echo "el repositorio no está inicializado"`
- Cambios en staging: !`git diff --cached || echo "el repositorio no está inicializado"`
- Cambios sin stagear: !`git diff || echo "el repositorio no está inicializado"`
- Últimos commits (para imitar el estilo): !`git log --oneline -10 || echo "el repositorio no está inicializado"`

Si alguna de las líneas anteriores dice "el repositorio no está inicializado", ese comando git falló
(no es un repo, o aún no tiene commits). Comprueba el motivo real con `git status` / `git rev-parse`
y decide qué hacer: por ejemplo, seguir sin historial de referencia para el estilo si solo faltan
commits, o avisar al usuario si no hay repositorio.

Pista del usuario (puede estar vacía): $ARGUMENTS

## Proceso

1. **Decide qué entra en el commit.**
   - Si hay cambios en staging, commitea solo eso.
   - Si no hay nada en staging, añade con `git add` los ficheros relevantes **por nombre** (nunca `git add -A` ni `git add .`).
   - No incluyas ficheros que puedan contener secretos (`.env`, credenciales) ni artefactos generados (`resttek.db`, `node_modules`, `dist`). Si los ves, avisa al usuario.
   - Si los cambios mezclan propósitos distintos (p. ej. una feature y un fix no relacionados), propón dividirlos en varios commits y haz el primero.
   - Si no hay cambios, díselo al usuario y termina.

2. **Redacta el mensaje** con este formato:

   ```
   <tipo>(<scope>)<!>: <descripción>

   <cuerpo opcional>

   <pie(s) opcional(es)>
   ```

3. **Haz el commit** con `git commit -m` (usa varios `-m` o un heredoc para cuerpo y pies). Después ejecuta `git status` y `git log -1` para confirmar y muestra el resultado.

## Tipos permitidos

| Tipo       | Uso                                                              |
| ---------- | ---------------------------------------------------------------- |
| `feat`     | Nueva funcionalidad (SemVer MINOR)                               |
| `fix`      | Corrección de un bug (SemVer PATCH)                              |
| `docs`     | Solo documentación (`README.md`, `docs/`, `CLAUDE.md`)           |
| `style`    | Formato sin cambio de lógica (espacios, comas, CSS menor)        |
| `refactor` | Cambio de código que no arregla bug ni añade funcionalidad       |
| `perf`     | Mejora de rendimiento                                            |
| `test`     | Añadir o corregir tests                                          |
| `build`    | Dependencias, `package.json`, configuración de build             |
| `ci`       | Configuración de CI/CD                                           |
| `chore`    | Tareas de mantenimiento que no tocan código de producción ni tests (p. ej. `scripts/`) |
| `revert`   | Revierte un commit anterior                                      |

## Scope

Opcional, en minúsculas y entre paréntesis. Usa el paquete o área afectada:

- Paquetes: `api`, `web-admin`, `web-empleados`, `web-clientes`, `web-shared`
- Áreas transversales: `docs`, `scripts`, `deps`
- Dentro de la API puedes afinar con el dominio: `api/order`, `api/employee`, `api/dish`, etc.

Omite el scope si el cambio abarca varios paquetes sin un foco claro.

## Reglas del mensaje

- **Descripción**: en español, modo imperativo o infinitivo coherente con el historial (`añade`, `corrige`, `elimina`), en minúsculas, **sin punto final** y de **máximo 72 caracteres** en la primera línea.
- Describe el **porqué** o el efecto, no una lista de ficheros tocados.
- **Cuerpo** (opcional): separado por una línea en blanco; explica motivación y contraste con el comportamiento anterior. Ajusta a ~100 caracteres por línea.
- **Breaking changes**: añade `!` tras el tipo/scope (`feat(api)!: ...`) **y** un pie `BREAKING CHANGE: <qué se rompe y cómo migrar>`.
- **Pies**: referencias a issues como `Closes #123` o `Refs #45`.
- Un commit = un propósito. Elige el tipo que mejor describa el cambio principal.
- No uses `--no-verify`, no hagas `--amend` ni `push` salvo que el usuario lo pida explícitamente.
- Mantén las atribuciones/trailers que indiquen las instrucciones de la sesión.

## Ejemplos

```
feat(api/order): permite cancelar un pedido pendiente
```

```
fix(web-empleados): evita duplicar el polling al reabrir la vista de cocina

El intervalo se creaba en cada navegación y no se limpiaba en ngOnDestroy.
```

```
refactor(api)!: renombra el rol gerente a manager en las respuestas

BREAKING CHANGE: el campo `role` devuelve `manager` en lugar de `gerente`.
Closes #42
```

```
docs: documenta el proceso de seed en el README
```

```
build(deps): actualiza Angular a 21.1
```

## Si $ARGUMENTS no está vacío

Úsalo como orientación para el tipo, el scope o el contenido de la descripción, pero verifica que concuerde con el diff real. Si no concuerda, prevalece el diff y menciona la discrepancia.
