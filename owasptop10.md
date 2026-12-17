# Auditoría OWASP Top 10:2025 — `packages/api`

**Fecha:** 2026-12-17 · **Alcance:** código fuente de `packages/api` (API Express 5 + TypeScript + SQLite) y sus dependencias.
**Método:** revisión estática del código (sin arrancar el servidor), `npm audit` y `npm outdated`. Dos revisiones en paralelo, cinco categorías cada una; los hallazgos duplicados se han fusionado.

> Las rutas de fichero son relativas a `packages/api/src/` salvo que se indique otra cosa.

## Resumen

| Severidad | Nº |
|---|---|
| 🔴 Crítica | 1 |
| 🟠 Alta | 6 |
| 🟡 Media | 9 |
| 🟢 Baja | 13 |
| ℹ️ Informativa | 1 |

| Categoría OWASP 2025 | Hallazgos |
|---|---|
| A01 Broken Access Control | 2, 5, 14, 23 |
| A02 Security Misconfiguration | 1, 7, 15, 19, 24, 25 |
| A03 Software Supply Chain Failures | 6, 16, 27, 28, 30 |
| A04 Cryptographic Failures | 1, 15 |
| A05 Injection | — (sin hallazgos) |
| A06 Insecure Design | 3, 12, 13 |
| A07 Authentication Failures | 1, 7, 8, 9, 17, 18, 22 |
| A08 Software or Data Integrity Failures | 12, 18, 20 |
| A09 Security Logging and Alerting Failures | 10, 29 |
| A10 Mishandling of Exceptional Conditions | 3, 4, 11, 19, 20, 21, 26 |

**Prioridad de corrección:** 1 → 2 → 3/4 → 5 → 6. Los hallazgos 1 a 4 se explotan sin credenciales o con una cuenta de cliente que cualquiera puede crear con `POST /auth/register`.

---

## 🔴 Crítica

### 1. Secreto JWT fijo en el código y `dotenv` sin cargar: se pueden falsificar tokens de admin
**Categoría:** A04 · A02 · A07 · **Confianza:** alta

- **Ubicación:** `contexts/shared/infrastructure/http/middlewares.ts:4`, `contexts/employee/infrastructure/BcryptAuthService.ts:5`, `packages/api/package.json` (`dotenv`).
- **Descripción:**
  - Los dos ficheros usan `process.env.JWT_SECRET || 'super-secret-resttek-key'`, así que el secreto por defecto está en el repositorio.
  - `dotenv` es una dependencia, pero no se importa en ningún sitio. Un `JWT_SECRET` definido en un `.env` se ignora, y en la práctica siempre se usa el valor por defecto.
  - `authenticate` confía por completo en el payload (`role`, `restaurantId`).
- **Explotación:** el atacante firma `{"id":"x","role":"admin","restaurantId":null}` con HS256 y ese secreto. Con el token resultante llama a `POST /api/v1/employees` y crea un admin persistente. Tiene control total de la API sin ninguna credencial.
- **Corrección:**
  - Eliminar el valor por defecto y hacer que el arranque falle si falta `JWT_SECRET` o si mide menos de 32 bytes aleatorios.
  - Centralizar el secreto en `config/`.
  - Cargar `.env` con `import 'dotenv/config'` en `server.ts` o con `node --env-file`.
  - Pasar `algorithms: ['HS256']` a `jwt.verify`.
  - Rotar el secreto.

---

## 🟠 Alta

### 2. Pedidos sin autorización ni aislamiento por restaurante (IDOR)
**Categoría:** A01 · **Confianza:** alta

- **Ubicación:** `routes/order.routes.ts:14-18` (solo `authenticate`), `controllers/order.controller.ts:28-41, 57-68, 70-85`, `services/order.service.ts:53-84`.
- **Descripción:** ninguna ruta de pedidos aplica `authorize()` ni comprueba que el pedido pertenezca al restaurante del usuario o al cliente que lo pide.
- **Explotación:** con una cuenta de cliente auto-registrada se puede:
  - `GET /api/v1/orders/active?restaurantId=rest-2`: ver los pedidos activos de cualquier restaurante.
  - `GET /api/v1/orders/<id>`: ver cualquier pedido ajeno.
  - `PATCH /api/v1/orders/<id>/items/<itemId>/status` con `{"status":"entregado"}`: hacer desaparecer pedidos de la pantalla de cocina de cualquier restaurante.
- **Corrección:**
  - En `/active` y `PATCH status`: `authorize(['admin','manager','camarero','cocinero'])` y exigir `restaurantId === req.user.restaurantId` (salvo admin).
  - En `GET /:id`: permitir solo al cliente dueño o al personal del mismo restaurante.

### 3. Denegación de servicio por `quantity` sin límite al crear pedidos
**Categoría:** A06 · A10 · **Confianza:** alta

- **Ubicación:** `services/order.service.ts:27-37`, `repositories/order.repository.ts:50-55`.
- **Descripción:** el servicio crea un objeto en memoria y luego hace un `INSERT` por cada unidad pedida. `quantity` no se valida (ni tipo, ni entero, ni máximo) y tampoco se limita el tamaño de `items`.
- **Explotación:** `POST /api/v1/orders {"restaurantId":"rest-1","items":[{"dishId":"<id>","quantity":1e9}]}`. El bucle síncrono bloquea el event loop y agota la memoria, y el proceso cae para todos los usuarios. Con `1e6` no cae, pero satura SQLite e inunda las pantallas de cocina.
- **Corrección:**
  - Validar `Number.isInteger(q) && 1 <= q <= 50`.
  - Exigir que `items` sea un array no vacío y acotado.
  - Limitar el total de unidades por pedido.
  - Añadir rate limiting en `POST /orders`.

### 4. ReDoS en la validación de email, accesible sin autenticación
**Categoría:** A10 · **Confianza:** alta (tiempos medidos)

- **Ubicación:** `contexts/shared/domain/value-objects/Email.ts:14`. Se alcanza desde `POST /api/v1/auth/register`, que es público.
- **Descripción:**
  - La regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` tiene backtracking cuadrático porque `[^\s@]` también acepta `.`.
  - No hay límite de longitud previo.
  - Medido en Node: `"a@" + "."×99 900 + " "` (un body de menos de 100 KB) bloquea el event loop unos **4,9 s**.
- **Explotación:** unas pocas peticiones de registro concurrentes por segundo dejan la API inutilizable.
- **Corrección:**
  - Comprobar `email.length <= 254` antes de aplicar la regex.
  - Usar una regex sin ambigüedad (`^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$`) o una librería de validación.

### 5. Acceso entre restaurantes en platos: un gerente modifica o borra platos de otros restaurantes
**Categoría:** A01 · **Confianza:** alta

- **Ubicación:** `routes/dish.routes.ts:14-18`, `controllers/dish.controller.ts:11-18, 37, 49, 65`, `services/dish.service.ts:48-78`.
- **Descripción:**
  - `create` usa `req.params.restaurantId` sin compararlo con el `restaurantId` del token.
  - `getById`, `update` y `delete` buscan solo por `:id` e ignoran `:restaurantId`.
- **Explotación:** el gerente de rest-1 obtiene los IDs de platos de rest-2 desde el endpoint público. Después puede hacer `PUT /restaurants/rest-1/dishes/<idDeRest2>` con `price: 0.01, available: false`, y también `DELETE` o `POST` sobre `/restaurants/rest-2/dishes`. Camareros y cocineros pueden además leer recetas de otros restaurantes.
- **Corrección:**
  - Crear un middleware `requireSameRestaurant` que compare `req.params.restaurantId` con `req.user.restaurantId` (salvo admin).
  - En el servicio, buscar siempre por `(id, restaurantId)`.

### 6. `body-parser` 2.2.2 vulnerable a DoS (dependencia en tiempo de ejecución)
**Categoría:** A03 · **Confianza:** media (basado en el advisory, no reproducido)

- **Ubicación:** `app.ts:17` (`express.json()`). Es una dependencia transitiva: `express@5.2.1` → `body-parser@2.2.2`.
- **Descripción:** está afectado por GHSA-27r3-jxmh-p828 (CVSS 7.5, DoS por bytes extra tras un body comprimido) y GHSA-v422-hmwv-36x6 (baja). `express.json()` descomprime por defecto, así que el fallo está expuesto en todos los endpoints con body, incluidos los públicos `/auth/*`.
- **Corrección:** actualizar `express` a 5.3.0 o forzar `body-parser >= 2.4.0`. Si no hace falta descomprimir, usar `inflate: false`.

### 7. Cuentas sembradas con contraseña igual al email (admin incluido)
**Categoría:** A07 · A02 · **Confianza:** media (depende del despliegue)

- **Ubicación:** `scripts/seed.ts:15-27, 44-56` y `README.md`.
- **Descripción:**
  - Hay un admin y 9 usuarios cuya contraseña es su email, y están documentados en el README.
  - El seed no comprueba `NODE_ENV` y usa la misma BD que la API.
- **Explotación:** si se ejecuta el seed en un entorno accesible, basta `POST /auth/login` con `admin@resttek.com` / `admin@resttek.com` para tener control total.
- **Corrección:**
  - Hacer que el seed se niegue a ejecutarse en producción.
  - Generar contraseñas aleatorias o leerlas de variables de entorno.
  - Forzar el cambio de contraseña en el primer login.
- **Severidad:** Alta si llega a un entorno real; baja si solo se usa en desarrollo.

---

## 🟡 Media

### 8. Sin rate limiting ni protección contra fuerza bruta
**Categoría:** A07 · A06 · **Confianza:** alta

- **Ubicación:** `contexts/employee/infrastructure/http/auth.routes.ts:6-7`, `app.ts:16-27`.
- **Descripción:** no hay límite de intentos en el login, ni bloqueo de cuenta, ni CAPTCHA en el registro. Esto agrava los hallazgos 3, 4, 9 y 17.
- **Corrección:**
  - `express-rate-limit` por IP y por cuenta en `/auth/*` y `POST /orders`.
  - Retraso progresivo o bloqueo tras N fallos.

### 9. Sin política de contraseñas
**Categoría:** A07 · **Confianza:** alta

- **Ubicación:** `contexts/employee/application/RegisterClientUseCase.ts:38`, `CreateEmployeeUseCase.ts:28`, `domain/Employee.ts:50-52`.
- **Descripción:** se acepta `password: ""`. Si no se envía `password`, bcrypt lanza un error y la API responde 500.
- **Corrección:** crear un value object `Password` con longitud mínima de 12 y máxima de 72 bytes (límite de bcrypt), validación de tipo y comprobación contra listas de contraseñas filtradas.

### 10. Ausencia total de logging y alertas de seguridad
**Categoría:** A09 · **Confianza:** alta

- **Ubicación:**
  - `LoginUseCase.ts:31-38` (logins fallidos).
  - `middlewares.ts:12-37` (401 y 403 silenciosos).
  - `errorHandler.ts:32` y `order.controller.ts` (errores 500 tragados).
  - Las mutaciones sensibles (empleados, estados de pedidos, borrados) no dejan traza de auditoría.
- **Descripción:** los únicos `console.*` son los de arranque en `server.ts`. La fuerza bruta, los tokens falsificados, los ataques de DoS y el abuso de pedidos no dejan ningún rastro.
- **Corrección:**
  - Logger estructurado (pino o winston) con id de correlación.
  - Registrar logins (email e IP, nunca la contraseña), los 401/403, los 500 con su stack y las mutaciones con `user.id`.
  - Alertas por umbral.

### 11. Operaciones de varios pasos sin transacciones: estado inconsistente
**Categoría:** A10 · **Confianza:** alta

- **Ubicación:** `repositories/dish.repository.ts:56-83`, `repositories/order.repository.ts:44-56`. En `src/` no hay ni un `BEGIN`.
- **Descripción:** con `PRAGMA foreign_keys = ON`, un ID inexistente hace fallar la operación a mitad y no hay rollback:
  - `PUT` de un plato con un `ingredientId` inválido: el plato se actualiza, **se borra su receta** y la API responde 500.
  - `POST` de un plato con un ingrediente inválido: el plato queda creado sin ingredientes.
  - `POST /orders` con un `dishId` inválido en el segundo ítem: el pedido queda guardado con solo parte de sus ítems.
- **Corrección:** crear un helper `transaction()` en `Database` (`BEGIN … COMMIT/ROLLBACK`) y validar que los IDs existen antes de escribir.

### 12. Los pedidos aceptan datos incoherentes con el negocio
**Categoría:** A06 · A08 · **Confianza:** alta

- **Ubicación:** `controllers/order.controller.ts:9-17`, `services/order.service.ts:21-51`.
- **Descripción:**
  - `restaurantId` y `tableId` llegan del body sin comprobación, así que un camarero de rest-1 puede crear pedidos en rest-2.
  - No se comprueba que el plato pertenezca al restaurante ni que esté `available`.
  - Se aceptan pedidos con `items: []`.
- **Corrección:**
  - Validar que cada plato existe, pertenece al restaurante y está disponible.
  - Para el personal, forzar `restaurantId = req.user.restaurantId`.
  - Rechazar los pedidos vacíos.

### 13. Las transiciones de estado de los ítems no se controlan
**Categoría:** A06 · **Confianza:** alta

- **Ubicación:** `services/order.service.ts:80-83`.
- **Descripción:** solo se comprueba que el estado sea uno de los 4 válidos. Un ítem `entregado` puede volver a `pendiente`, y cualquier rol puede marcar `listo`.
- **Corrección:** implementar una máquina de estados `pendiente → preparando → listo → entregado` con permisos por rol: cocina avanza hasta `listo` y sala pasa de `listo` a `entregado`.

### 14. Acceso entre restaurantes en la lectura de ingredientes y stock
**Categoría:** A01 · **Confianza:** alta

- **Ubicación:** `routes/ingredient.routes.ts:15-16`, `controllers/ingredient.controller.ts:25, 34`.
- **Explotación:** el cocinero de rest-1 llama a `GET /restaurants/rest-2/ingredients` y obtiene el inventario de otro restaurante. La escritura es solo para admin.
- **Corrección:** el mismo middleware de pertenencia al restaurante que en el hallazgo 5.

### 15. No hay `.gitignore` en la raíz ni en la API: la BD y los `.env` se pueden commitear
**Categoría:** A02 · A04 · **Confianza:** alta

- **Ubicación:** raíz del repo y `packages/api`. `packages/api/resttek.db` aparece como no rastreado y no está ignorado.
- **Descripción:** la BD contiene hashes bcrypt (de contraseñas triviales), emails y datos personales. Un `git add .` la publicaría, junto con cualquier `.env`.
- **Corrección:** crear un `.gitignore` en la raíz con `node_modules/`, `*.db`, `.env*` (y la excepción `!.env.example`), `.DS_Store` y `.angular/`.

### 16. `sqlite3@5.1.7` arrastra `tar` y `node-gyp` con advisories críticos
**Categoría:** A03 · **Confianza:** alta (`npm audit`)

- **Descripción:**
  - `npm audit` da 26 vulnerabilidades: 5 críticas, 11 altas, 7 moderadas y 3 bajas.
  - Las de `tar` (GHSA-23hp-3jrh-7fpw, path traversal), `node-gyp`, `cacache` y otras llegan por `sqlite3`.
  - Afectan a la instalación (install scripts nativos), no a la API en ejecución.
- **Corrección:**
  - Migrar a `sqlite3@6` (versión mayor), `better-sqlite3` o `node:sqlite`.
  - Ejecutar `npm audit` en CI y usar `npm ci`.

---

## 🟢 Baja

### 17. Enumeración de usuarios
**Categoría:** A07 · **Confianza:** alta (registro) / media (tiempos)

- **Ubicación:** `RegisterClientUseCase.ts:33-36`, `LoginUseCase.ts:29-33`.
- **Descripción:**
  - El registro responde «Email is already in use», lo que confirma qué cuentas existen.
  - El login no ejecuta `bcrypt.compare` cuando el usuario no existe, y esa diferencia de tiempo se puede medir.
- **Corrección:** comparar contra un hash ficticio, dar una respuesta genérica en el registro y aplicar rate limiting.

### 18. JWT sin revocación y con claims que no se vuelven a comprobar
**Categoría:** A07 · A08 · **Confianza:** alta

- **Ubicación:** `BcryptAuthService.ts:17-19` (`expiresIn: '8h'`), `middlewares.ts:25-35`.
- **Descripción:** si un empleado cambia de rol o de restaurante, o se le da de baja, su token anterior sigue siendo válido hasta 8 horas. No hay logout en el servidor.
- **Corrección:** tokens cortos con refresco y una `tokenVersion` o lista de revocación, o volver a leer rol y restaurante en `authenticate`.

### 19. Mensajes de error internos devueltos al cliente
**Categoría:** A02 · A10 · **Confianza:** alta

- **Ubicación:** `controllers/order.controller.ts:20-21`, `errorHandler.ts:25-28`.
- **Descripción:**
  - `POST /orders` devuelve tal cual los mensajes de SQLite (`SQLITE_CONSTRAINT: FOREIGN KEY…`) y los de los `TypeError` (`request.items is not iterable`).
  - El `errorHandler` también expone `DatabaseNotInitializedError`.
- **Corrección:** que `OrderController` use `next(error)`. Responder con el mensaje solo para los `AppError` conocidos, y con un 500 genérico en el resto de casos.

### 20. Falta de validación de tipos: errores 500 y datos corruptos
**Categoría:** A08 · A10 · **Confianza:** alta

- **Ubicación:** `services/dish.service.ts:100-118`, `services/ingredient.service.ts:84-87`, `services/restaurant.service.ts:105-115`, `models/dish.model.ts:34-39`, `models/order.model.ts:30`, `controllers/dish.controller.ts:54`.
- **Descripción:**
  - `price: "abc"` pasa la validación y se guarda como texto. A `currentStock` le pasa lo mismo.
  - Un campo que no es string produce `.trim is not a function` y un 500.
  - Si se omite `available` en un `PUT`, el plato queda como no disponible.
  - El importe de los pedidos históricos se calcula con el precio actual del plato (`order.repository.ts:145`), así que cambiar un precio altera pedidos pasados.
- **Corrección:**
  - Validar los esquemas en la frontera HTTP (zod o valibot) con `Number.isFinite`.
  - Convertir todos los errores de validación en `AppError`.
  - Guardar `unit_price` en `order_items`.

### 21. El `errorHandler` clasifica mal los errores
**Categoría:** A10 · **Confianza:** alta

- **Ubicación:** `errorHandler.ts:15-32`, `order.controller.ts:79-80`.
- **Descripción:**
  - Los errores de `body-parser` (JSON malformado, body demasiado grande) acaban como 500.
  - El 404 depende de una lista de nombres de clase: `OrderNotFoundError` no está en ella y sale como 400.
- **Corrección:** respetar `err.status` cuando sea menor que 500 y añadir un `statusCode` a cada `AppError`.

### 22. Emails sin normalizar
**Categoría:** A07 · **Confianza:** alta

- **Ubicación:** `contexts/shared/domain/value-objects/Email.ts:6-10`, `config/database.ts:108`.
- **Descripción:** se puede registrar `ADMIN@resttek.com` como cliente, una cuenta visualmente casi idéntica a la del admin.
- **Corrección:** aplicar `trim().toLowerCase()` en `Email` y `COLLATE NOCASE` en la columna.

### 23. Datos del restaurante y del propietario expuestos
**Categoría:** A01 · **Confianza:** alta (comportamiento) / media (severidad)

- **Ubicación:** `routes/restaurant.routes.ts:16`, `routes/restaurant.public.routes.ts:13-14`, `controllers/restaurant.controller.ts:80-92`.
- **Descripción:**
  - `GET /restaurants/:id` no filtra por restaurante, al contrario que `getAll`.
  - Los endpoints públicos devuelven el nombre, el email y el teléfono del propietario.
- **Corrección:** usar un DTO público reducido y comprobar la pertenencia al restaurante en `/restaurants/:id`.

### 24. CORS abierto a cualquier origen
**Categoría:** A02 · **Confianza:** alta

- **Ubicación:** `app.ts:16` (`cors()`, que envía `Access-Control-Allow-Origin: *`).
- **Descripción:** el impacto es limitado porque la autenticación usa un Bearer en cabecera, no cookies.
- **Corrección:** una lista blanca de orígenes por entorno.

### 25. Sin cabeceras de seguridad y con `X-Powered-By: Express`
**Categoría:** A02 · **Confianza:** alta

- **Ubicación:** `app.ts:14-17`.
- **Corrección:** `app.disable('x-powered-by')`, `helmet()` y `Cache-Control: no-store` en `/auth/*`.

### 26. Un `limit` negativo elimina la paginación de empleados
**Categoría:** A10 · **Confianza:** alta

- **Ubicación:** `contexts/employee/infrastructure/http/EmployeeController.ts:38-39`.
- **Descripción:** `LIMIT -1` en SQLite significa sin límite, y tampoco hay un máximo. Solo afecta a admin.
- **Corrección:** `Math.min(Math.max(limit, 1), 100)` y exigir `offset >= 0`.

### 27. Dependencias de desarrollo con advisories críticos
**Categoría:** A03 · **Confianza:** alta

- **Descripción:**
  - `vitest@3.2.4`, `vite` y `tinypool` están afectados por GHSA-5xrq-8626-4rwp, GHSA-p4f5-76q4-ffq7 y otros.
  - Solo son explotables si la UI de Vitest o el servidor de desarrollo quedan expuestos en la red.
- **Corrección:** actualizar `vitest` a 3.2.7 o superior.

### 28. `proxy-addr` y `qs` vulnerables, sin explotación posible con la configuración actual
**Categoría:** A03 · **Confianza:** media

- **Descripción:**
  - `proxy-addr` solo es explotable con `trust proxy`, que no está activado.
  - Express 5 usa el parser de query `simple`, no `qs`.
- **Corrección:** se resuelven al actualizar a `express@5.3.0`.

### 29. El seed imprime las credenciales en claro
**Categoría:** A09 · **Confianza:** alta

- **Ubicación:** `scripts/seed.ts:27, 56`.
- **Corrección:** no registrar contraseñas en los logs.

## ℹ️ Informativa

### 30. Rangos `^` en `package.json`
**Categoría:** A03

- **Descripción:** el riesgo está mitigado porque `package-lock.json` está versionado. Hay paquetes desactualizados: `express` (5.2.1 → 5.3.0), `sqlite3` (5.1.7 → 6.0.1), `vitest`, `tsx` y `dotenv`.
- **Corrección:** instalar con `npm ci` en CI.

---

## Controles revisados que están correctos

- **A05 Injection, sin hallazgos:**
  - Todas las consultas SQL de los 5 repositorios, del seed y de las migraciones usan placeholders `?`.
  - La única concatenación (`SqliteEmployeeRepository.findAll`) añade solo fragmentos constantes.
  - No hay `ORDER BY` ni `LIKE` dinámicos, ni `child_process`, `exec` o `eval`.
  - **XSS almacenado:** los frontends no usan `innerHTML` ni `bypassSecurityTrust*`. Angular escapa la interpolación y sanea `[src]`.
- **A04:**
  - Las contraseñas se guardan con bcrypt (coste 10).
  - `passwordHash` nunca se devuelve.
  - El JWT no lleva datos sensibles.
  - `jsonwebtoken` 9 rechaza `alg: none`.
  - Los IDs se generan con `crypto.randomUUID`.
- **A01:** `/employees` y la escritura de restaurantes e ingredientes son solo para admin. `GET /restaurants` y `/orders/mine` filtran usando el token. No hay peticiones salientes, así que no hay SSRF.
- **A06 y A07:**
  - El auto-registro fuerza `role: 'cliente'`.
  - El login da el mismo mensaje para usuario inexistente y contraseña incorrecta.
  - El JWT caduca, y `authenticate`/`authorize` fallan en cerrado.
- **A08:**
  - No hay asignación masiva: los controladores escogen los campos del body uno a uno.
  - `clientId` sale del token.
  - El precio del pedido no lo controla el cliente.
  - No hay deserialización insegura.
- **A10:**
  - Express 5 propaga los rechazos de los handlers async.
  - Si la BD no se inicializa, el servidor sale con `exit(1)`.
  - No se devuelven stack traces.
- **A02:** no se sirven ficheros estáticos (la BD no es accesible por HTTP), `express.json()` mantiene el límite de 100 KB y `/health` no revela información.
