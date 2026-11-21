# 7. Buenas decisiones que deben preservarse

Estas decisiones resuelven problemas reales. Cualquier mejora futura tiene que
mantenerlas.

| Decisión | Dónde | Qué problema evita |
|---|---|---|
| Prescripción calculada en cada lectura con una sola función | `src/subsystems/cases/core/domain/prescription.ts:228`, usada por `cases`, `reporting` y `deadlines` | Que la ficha, el tablero y el aviso muestren fechas distintas, o que una fecha guardada quede vieja después de un acto interruptivo |
| Fechas civiles a medianoche UTC y `ClockPort.today()` en la zona horaria del estudio | `src/shared/infrastructure/clock/cordoba-clock.adapter.ts` | El error de un día por zona horaria, que la propia arquitectura identifica como el más grave (§7.7) |
| Días hábiles "incompletos a propósito" y documentados | `src/subsystems/cases/core/domain/business-days.ts` | Una lista de feriados inventada que parece correcta y no lo es |
| Autorización por causa en la entidad | `src/subsystems/cases/core/domain/entities/case/case.entity.ts:543-591` | Reglas repetidas en los controladores, y permisos que existen solo en la interfaz |
| Revocación verificada en cada pedido | `src/subsystems/identity/infrastructure/acl/access-token-verifier.adapter.ts` | Que un usuario dado de baja siga operando hasta que venza su token |
| Drive nunca hace fallar la operación de negocio | D-60, D-83, D-104; estado de carpeta pendiente en la causa | Atar la disponibilidad del estudio a la de Google |
| Transacción ambiental con `AsyncLocalStorage`, sin llamadas externas adentro | `src/shared/infrastructure/prisma/prisma.service.ts:99-123` | Conexiones bloqueadas esperando a Drive, y casos de uso que conocen a Prisma |
| Idempotencia del aviso con `NULLS NOT DISTINCT` y ventana de preaviso | índice `sent_notifications_once_key`; `src/subsystems/deadlines/core/domain/deadline-notice-kind.ts` | Correos duplicados al reintentar, y avisos perdidos por una corrida faltante |
| Log sin query string ni cuerpos | `src/shared/infrastructure/logging/request-log.serializers.ts` | Apellidos y DNI en los logs del hosting |
| Descargas validadas contra la carpeta de la causa | `CaseDocument.isIn` (`case-document.entity.ts:147`) | Usar el permiso amplio de Drive para leer archivos ajenos a la causa |
| Validación de entorno que lista todo lo que falta | `src/config/env.validation.ts` | Arranques fallidos de a una variable por vez |
| Filtro global de errores con un único sobre | `src/shared/infrastructure/http/domain-error.filter.ts` | Stacks expuestos y respuestas de error con formas distintas |
| Integración contra PostgreSQL real, con Drive en memoria | `test/shared/harness/` | Tests que pasan con un mock de la base y fallan con la real, o que tocan el Drive de alguien |
| Simplicidad proporcional | Ordenamiento en memoria en `list-cases.use-case.ts`; eventos en memoria; sin caché | Infraestructura que el equipo no podría mantener |
