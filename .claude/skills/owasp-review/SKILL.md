---
name: owasp-review
description: Procedimiento y checklist para revisar un paquete del monorepo Resttek contra una o varias categorías del OWASP Top 10:2025, con la plantilla de formato de los hallazgos. La usan el agente owasp-auditor y sus subagentes owasp-category-reviewer.
user-invocable: false
---

# Revisión OWASP Top 10:2025 por categorías

Revisa el paquete indicado (por defecto `packages/api`) **solo en las categorías que te hayan asignado**, y devuelve los hallazgos con el formato de la plantilla `.claude/skills/owasp-review/assets/finding-template.md`. Léela antes de redactar.

## Reglas

- **Solo lectura.** No crees ni modifiques ficheros del repositorio, ni siquiera a través de Bash (nada de `>`, `sed -i`, `npm install`, `npm audit fix`). No arranques el servidor ni ejecutes `npm run seed`.
- Comandos permitidos: `npm audit --json`, `npm outdated`, `npm ls`, `git status`, `git ls-files`, `git check-ignore`, `node -e` para mediciones. Si necesitas un script (p. ej. para medir un ReDoS), créalo en el directorio temporal de la sesión, nunca en el repo.
- **Cada hallazgo debe verificarse leyendo el código real** y llevar `fichero:línea`. Si algo es una deducción que no has comprobado, márcalo con confianza media o baja y dilo.
- No analices categorías que no te hayan asignado. Si ves algo de otra categoría, menciónalo en una línea al final como "fuera de alcance", sin desarrollarlo.

## Preparación

1. Lee `CLAUDE.md` en la raíz para entender la arquitectura: contexto `employee` hexagonal en `src/contexts/`, el resto por capas (`models/ repositories/ services/ controllers/ routes/`), `authenticate`/`authorize` y `errorHandler` en `src/contexts/shared/`, errores en `src/errors/`, configuración en `src/config/`.
2. Lee `src/app.ts` y lista todas las rutas montadas. Es tu mapa para el resto de la revisión.

## Checklist por categoría

### A01 Broken Access Control
- Construye una tabla **endpoint → `authenticate` → `authorize` (roles) → ¿comprueba que el recurso pertenece al restaurante del usuario?** recorriendo todas las rutas, incluidas las de `contexts/employee/infrastructure/http/`.
- IDOR: controladores que buscan por `:id` e ignoran `:restaurantId` o el dueño (`clientId`).
- Valores de `restaurantId` tomados de la query o del body en vez del token.
- Endpoints públicos (`/public/...`) que devuelven datos de más (propietario, emails, teléfonos).
- CORS, SSRF (peticiones salientes con URLs del usuario).

### A02 Security Misconfiguration
- Secretos y valores por defecto en el código; ¿se carga realmente `dotenv`?
- `cors()`, `helmet`, `x-powered-by`, `Cache-Control` en respuestas con token.
- Límites del body, ficheros estáticos servidos, endpoints de debug.
- Mensajes de error que exponen detalles internos (SQLite, `TypeError`).
- `.gitignore`: ¿están ignorados `*.db`, `.env*` y `node_modules`?
- Seed con credenciales por defecto sin protección por `NODE_ENV`.

### A03 Software Supply Chain Failures
- `npm audit --json` (raíz y workspace) y `npm outdated`.
- Para cada advisory: ¿es de runtime o de desarrollo? ¿El código vulnerable está realmente expuesto con la configuración actual? (Compruébalo en `node_modules` si hace falta.) Ajusta la severidad a la exposición real, no solo al CVSS del advisory.
- Lockfile versionado (`git ls-files`), rangos `^`, scripts de instalación nativos.

### A04 Cryptographic Failures
- Algoritmo y coste del hash de contraseñas; ¿se devuelve alguna vez `passwordHash`?
- Secreto JWT: origen, longitud, valor por defecto, `algorithms` en `jwt.verify`.
- Datos sensibles en el payload del JWT, en logs o en ficheros versionables.
- Generación de IDs y tokens (`randomUUID` frente a `Math.random`).

### A05 Injection
- Revisa **una por una** todas las consultas SQL de los repositorios, el seed y las migraciones: ¿placeholders `?` o concatenación/plantillas? Presta atención a `ORDER BY`, `LIMIT`, `LIKE` y nombres de columna dinámicos.
- `child_process`, `exec`, `eval`, `new Function`.
- XSS almacenado: qué texto guarda la API sin sanear y **cómo lo pintan los frontends** (`innerHTML`, `bypassSecurityTrust*`, `[src]`/`[href]` con URLs del usuario).

### A06 Insecure Design
- Lógica de negocio: cantidades y precios sin límites, pedidos vacíos, platos de otro restaurante o no disponibles.
- Máquina de estados de los pedidos (`pendiente → preparando → listo → entregado`) y quién puede hacer cada transición.
- Auto-registro con rol elevado, falta de rate limiting por diseño.

### A07 Authentication Failures
- Login y registro: política de contraseñas, fuerza bruta, bloqueo, rate limiting.
- Enumeración de usuarios (mensajes distintos, diferencias de tiempo).
- JWT: caducidad, revocación, claims que nunca se vuelven a comprobar en la BD.
- Normalización de emails (mayúsculas, espacios).

### A08 Software or Data Integrity Failures
- Asignación masiva: ¿los controladores pasan `req.body` entero o eligen campos?
- Confianza en datos del cliente (precios, `clientId`, `restaurantId`, roles).
- Validación de tipos en la frontera HTTP; deserialización insegura.

### A09 Security Logging and Alerting Failures
- ¿Se registran logins fallidos, 401/403, errores 500 y mutaciones sensibles con el usuario que las hace?
- ¿Aparecen contraseñas, tokens o datos personales en los logs?
- Alertas o umbrales.

### A10 Mishandling of Exceptional Conditions
- `errorHandler`: cómo clasifica errores (por nombre de clase, `status` de Express), qué devuelve al cliente.
- Controladores con `try/catch` propio en vez de `next(error)`.
- Operaciones de varios pasos sin transacción (`BEGIN/COMMIT`) que dejan estado inconsistente.
- Entradas que provocan 500 en vez de 400 (tipos inesperados, campos ausentes).
- DoS: bucles sobre valores del usuario, regex con backtracking (**mídelo** con `node -e` si sospechas ReDoS), paginación sin límites.
- ¿Los middlewares fallan en cerrado?

## Severidad

| Nivel | Criterio |
|---|---|
| Crítica | Explotable por red sin credenciales (o con una cuenta que cualquiera puede crear) y con impacto total: toma de control, acceso a todos los datos. |
| Alta | Explotable con privilegios bajos y con impacto alto en un eje (C, I o D): IDOR masivo, caída del servicio, modificación de datos de otros tenants. |
| Media | Requiere un rol concreto o condiciones adicionales, o amplifica otros fallos (falta de logs, rate limiting, transacciones). |
| Baja | Impacto limitado, información menor, o solo explotable en configuraciones que hoy no se usan. |
| Informativa | Buenas prácticas sin riesgo explotable actual. |

## Salida

1. Los hallazgos con la plantilla, **ordenados de más a menos severo**.
2. La sección **Controles revisados sin problemas**, por categoría asignada, con lo que comprobaste.
3. Si aplica, una línea por cada observación "fuera de alcance".
