# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es

Resttek: plataforma de gestión de restaurantes. Monorepo con **npm workspaces** (`packages/*`): una API Node.js (Express 5 + TypeScript + SQLite) y tres apps Angular 21 (`web-admin`, `web-empleados`, `web-clientes`) más una librería compartida (`web-shared`). La documentación está en español; `README.md` y `docs/` tienen el detalle (arquitectura, glosario, modelo de datos).

## Comandos

Todo se lanza desde la raíz:

```bash
npm install                # un solo install para todos los paquetes
npm run seed               # datos de prueba (idempotente, INSERT OR IGNORE)
npm run dev:api            # API en :3000 (tsx watch)
npm run dev:admin          # :4200
npm run dev:empleados      # :4201
npm run dev:clientes       # :4202
npm test                   # Vitest, solo existe en la API
```

Test individual (desde `packages/api`):

```bash
npx vitest run src/services/order.service.test.ts
npx vitest run -t "nombre del test"
npm run test:watch
```

- No hay linter ni script de build configurado en la raíz. Los frontends tienen `npm run build -w @resttek/web-admin` (etc.), y **no tienen tests**.
- Las contraseñas de los usuarios sembrados son su propio email (`admin@resttek.com` / `admin@resttek.com`; lista completa en `README.md`).
- Variables de entorno opcionales: `PORT` (3000) y `JWT_SECRET` (tiene valor por defecto en código). `NODE_ENV=test` usa SQLite en memoria.

## Arquitectura: lo que exige leer varios ficheros

### API (`packages/api`): dos estilos conviven

- **Hexagonal + DDD solo en `src/contexts/employee/`** (domain → application → infrastructure, casos de uso con `execute()`, interfaces con prefijo `I`, entidad `Employee` con constructor privado + `Employee.create()`). `contexts/shared/` guarda `Email`, los middlewares `authenticate`/`authorize` y el `errorHandler`.
- **Por capas en `restaurant`, `dish`, `ingredient`, `order`**: carpetas transversales `models/`, `repositories/`, `services/`, `controllers/`, `routes/`, un fichero por dominio. Aquí no hay entidades con comportamiento: son `interface` planas, y la validación vive en el servicio y en funciones `normalizeX()` de `models/` (`trim()` + `toLowerCase()`, lanzan error de dominio).
- La composición de dependencias se hace **en el propio fichero de rutas** (`new Repo → new Service → new Controller`). Excepción: `employee`, que usa `contexts/employee/infrastructure/http/dependencies.ts`.
- Los routers anidados bajo `/restaurants/:restaurantId/...` necesitan `Router({ mergeParams: true })`.
- Imports con alias (`@config/*`, `@services/*`, `@employee/*`, `@shared/*`…, definidos en `tsconfig.json`) y **siempre con extensión `.js`** (paquete ESM, `module: nodenext`).
- Errores: `AppError` → `errors/DomainErrors.ts`. El `errorHandler` decide el HTTP por **nombre de clase** (404 para los `*NotFoundError` listados allí, 401 `InvalidCredentialsError`, 400 el resto de `AppError`). Al añadir un error "not found" nuevo hay que registrarlo en el `errorHandler` o saldrá como 400. `OrderNotFoundError` ya sufre esto, y `OrderController` no usa `next(error)` sino su propio `try/catch`.
- `authenticate`/`authorize` responden directamente (401/403) sin pasar por el `errorHandler`. Las rutas de pedidos **no aplican `authorize()`**: cualquier usuario autenticado puede cambiar el estado de cualquier ítem.
- SQLite: la clase `Database` (`config/database.ts`) crea las tablas con `CREATE TABLE IF NOT EXISTS` en `runInitialMigrations()`. No hay framework de migraciones: **añadir una columna no afecta a una BD ya creada**; hay que borrar `packages/api/resttek.db` y volver a ejecutar `npm run seed`. El mapeo `snake_case` → `camelCase` se hace con alias en el SQL.
- Tests unitarios junto al código, con dobles en carpetas `mocks/`. No hay tests HTTP (`supertest` está instalado pero sin uso).

### Particularidades del dominio

- **Los clientes son `Employee`**: no hay tabla de clientes, son filas de `employees` con `role = 'cliente'` y `restaurant_id = null`. Login y registro devuelven `{ token, employee }` para todos.
- Al crear un pedido, cada unidad se guarda como un `OrderItem` con `quantity: 1` (3 unidades → 3 filas), para que cocina marque el estado de cada una. Estados: `pendiente → preparando → listo → entregado`.
- El rol de gerente se almacena como `manager` (no `gerente`). La API cuelga de `/api/v1`, salvo `GET /health`. Hay rutas públicas en `/api/v1/public/...` para la app de clientes.

### Frontends (Angular 21, standalone + signals, zoneless)

- `web-admin` y `web-empleados`: features con `models/ pages/ services/ store/`. El patrón es **Service (HTTP, Observable) → Store (signals privadas + `asReadonly()`, `firstValueFrom`, trío datos/loading/error) → componente**.
- `web-clientes` **no sigue ese patrón**: modelos y servicios en `core/`, los componentes hacen `.subscribe()` directamente al servicio; el único store es `CartStore` (local). Su polling usa `setInterval` en el componente; `web-empleados` lo hace en `OrderStore`.
- `@resttek/web-shared` se consume **desde el fuente** (`main: src/index.ts`, sin compilar): los cambios requieren reiniciar el dev server del frontend. Contiene auth (`AuthStore`, `AuthService`, `authGuard`), interceptors (`authInterceptor`, `errorInterceptor` → 401 limpia sesión y va a `/login`), login/registro y el token `API_URL`.
- Trampa de estilos: `web-shared/src/lib/styles/base.css` **no lo importa nadie**. Cada app tiene su copia del design system en `src/styles.css` (la de `web-empleados` con extras), así que un cambio de estilo común hay que replicarlo en las tres.
- El filtrado por rol en `web-empleados` es solo de menú; la autorización real es de la API. Todos los frontends llegan a la API vía `proxy.conf.json` (`/api` → `localhost:3000`) y `environment.apiUrl = '/api/v1'`.
- `@resttek/web-shared` en los frontends: en `web-admin`/`web-empleados` los servicios importan `environment.apiUrl` directamente; en `web-clientes` inyectan `API_URL`.

## Scripts auxiliares

`scripts/seed-issues.sh` crea issues de GitHub desde `scripts/issues.json` con `gh` + `jq` (`--dry-run` para simular). Ver `scripts/README.md`.
