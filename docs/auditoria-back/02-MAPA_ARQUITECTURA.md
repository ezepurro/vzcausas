# 2. Mapa de arquitectura actual

## Estructura general

Un único proceso NestJS 11 (`src/main.ts`, `src/app.module.ts`) con prefijo
`/api/v1` (`src/app.setup.ts:30`), PostgreSQL vía Prisma 7 con el adaptador
`pg`, y ocho módulos en `src/subsystems/`. Cada subsistema sigue
`core/domain`, `core/application/use-cases` e
`infrastructure/{http,persistence,acl}`. Hay tres guards globales, en este
orden: limitador por IP, JWT y permisos (`src/app.module.ts:129-131`).

```mermaid
graph TD
  FE["Frontend React"] -->|"Bearer + cookie refresh"| HTTP["HTTP: Throttler, JwtAuth, Permissions, ValidationPipe, DomainErrorFilter"]
  GH["GitHub Actions (cron comentado)"] -.->|"POST internal/deadlines/daily-run + secreto"| DL
  HTTP --> ID["identity"]
  HTTP --> PE["people"]
  HTTP --> LP["legal-parameters"]
  HTTP --> CA["cases (núcleo)"]
  HTTP --> DO["documents"]
  HTTP --> RE["reporting"]
  HTTP --> DL["deadlines"]
  ID -->|"puerto: abogado vigente"| PE
  CA -->|"puertos ACL"| PE
  CA -->|"puertos ACL"| LP
  CA -->|"puerto síncrono: carátula, expediente, documentos"| DO
  CA ==>|"eventos en memoria"| DO
  DO ==>|"eventos de resultado"| CA
  DL -->|"puertos: plazos abiertos, prescripción"| CA
  DL -->|"puerto: correo del abogado"| ID
  RE -.->|"importa funciones de dominio"| CA
  RE -.->|"lectura directa (ADR-002)"| DB[("PostgreSQL")]
  ID --> DB
  PE --> DB
  LP --> DB
  CA --> DB
  DO --> DB
  DL --> DB
  DO -->|"OAuth: drive.file + drive.readonly"| GD["Google Drive"]
  DL -->|"OAuth: gmail.send"| GM["Gmail API"]
```

## Módulos y responsabilidades

| Subsistema | Responsabilidad real | Observaciones |
|---|---|---|
| `identity` | Usuarios, roles, login, refresh, cambio de contraseña, bloqueo progresivo | La verificación del token consulta usuario, sesión y roles en cada pedido (`src/subsystems/identity/infrastructure/acl/access-token-verifier.adapter.ts:96-146`) |
| `people` | Clientes y abogados | Falta `DELETE /lawyers` (HU15, P-05 y D-140) |
| `legal-parameters` | Estados procesales con su plazo, y calificaciones legales | Cambiar `prescriptionMonths` recalcula todas las causas (D-08) sin auditoría |
| `cases` | Causa por fuero (penal, administrativo, amparo), actos procesales e interruptivos, prescripción, carátula y expediente | `case.entity.ts` tiene 974 líneas; `prisma-case.repository.ts`, 775 |
| `documents` | Estructura de carpetas en Drive, modelos formales, PDF de carátula y expediente | Adaptador de Drive bien aislado; sin conciliación diaria ni manejo de permisos |
| `deadlines` | Detección diaria y digest por correo | Solo se carga si existen cinco variables (`src/app.module.ts:41-59`) |
| `reporting` | Tableros de abogado y de administrador | Solo lectura, comprobado. El reporte mensual (V6) no está implementado |
| `health` | `GET /health/db`, público | Sin throttling, sin datos sensibles |

## Dependencias entre subsistemas

- **Síncronas por puerto**, declarado por el consumidor. El adaptador vive en
  el proveedor (`people/infrastructure/acl/cases-people-lookup.adapter.ts`,
  por ejemplo) o en el consumidor cuando expone un caso de uso entero
  (`cases/infrastructure/acl/documents-cover-pdf.adapter.ts`), como permite
  `ARQUITECTURA_BACKEND_V1.md` §6.2.
- **Eventos de integración en memoria** entre `cases`, `people` y `documents`
  (`src/shared/infrastructure/events/`, ADR-005). Son best effort: se pierden
  si el proceso cae antes de que el listener corra.
- **`reporting` lee la base directo** (ADR-002) e importa funciones puras del
  dominio de `cases` (ver HB-17).

## Flujo de ejecución típico

Registrar un acto procesal:

1. `cases.controller.ts` recibe el `POST /cases/{caseId}/procedural-acts`
   después de los tres guards globales y del `ValidationPipe`.
2. `RegisterProceduralAct.execute` carga la causa y verifica que el actor sea
   el abogado responsable
   (`src/subsystems/cases/core/application/use-cases/procedural-act/register-procedural-act.use-case.ts:139-143`).
3. Consulta el estado procesal y su plazo por los puertos ACL de
   `legal-parameters`, y calcula el vencimiento con el puerto del calculador
   de días.
4. `Case.registerProceduralAct` decide si el acto pasa a ser el vigente.
5. Una transacción guarda el acto y el estado denormalizado de la causa
   (`:79-83`).
6. Cualquier error de dominio sale por `DomainErrorFilter` con el sobre del
   contrato.

## Integraciones

- **Google Drive**: `documents/infrastructure/storage/google-drive/`, con
  timeout por pedido, reintentos clasificados (`drive-retry.ts`,
  `drive-error.mapper.ts`) y escapado de las consultas. En los tests se
  reemplaza siempre por `InMemoryDocumentStorage`.
- **Gmail**: `deadlines/infrastructure/external/gmail-api-email.adapter.ts`,
  con tres intentos y backoff exponencial.
- **OAuth**: un único cliente compartido
  (`src/shared/infrastructure/google/google-oauth-client.service.ts`) con un
  refresh token en variable de entorno. Scopes pedidos en
  `scripts/google-authorize.ts:18-24`: `drive.file`, `drive.readonly` y
  `gmail.send`.
- **Disparo del proceso diario**: `POST /api/v1/internal/deadlines/daily-run`
  protegido con `X-Internal-Trigger-Secret`, pensado para GitHub Actions
  (`.github/workflows/deadlines-daily-run.yml`).

## Persistencia

27 migraciones hasta Sprint 5 (13/11/2026) en `prisma/migrations/`, con SQL
manual para lo que Prisma no expresa (`*_manual_constraints`): índices únicos
parciales (SAC entre causas vigentes), `NULLS NOT DISTINCT` en la clave de
idempotencia de `sent_notifications`, CHECKs de coherencia y un trigger que
hace `audit_log` de solo inserción. Las transacciones son ambientales con
`AsyncLocalStorage` (`src/shared/infrastructure/prisma/prisma.service.ts:99-123`).
