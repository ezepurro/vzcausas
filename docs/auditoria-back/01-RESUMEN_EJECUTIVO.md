# 1. Resumen ejecutivo

## Diagnóstico

El backend está bien diseñado para su escala. El monolito modular con
hexágono por subsistema está aplicado en el código y no solo en la estructura
de carpetas: las reglas jurídicas centrales (plazos, prescripción,
autorización por causa) son funciones puras o métodos de entidad, testeados
sin base de datos. Cada regla tiene una sola implementación, que comparten la
ficha de la causa, los tableros y el proceso diario.

**Preparación para producción: todavía no está listo.** Los bloqueos no son de
arquitectura sino de operación y de cumplimiento:

- el proceso diario de avisos no tiene un disparador activo y sus fallas no
  alertan a nadie;
- la auditoría de negocio cubre 8 operaciones de las sensibles, y faltan las
  más importantes;
- el acceso de los usuarios a la carpeta de Drive no se otorga ni se revoca,
  aunque el contrato lo promete;
- no hay CI, ni estrategia de respaldo, ni despliegue productivo.

**Madurez técnica:** alta en diseño y en pruebas de dominio, media en
seguridad, baja en operación.

## Fortalezas principales

- Dominio jurídico puro y testeable: `prescription.ts`, `business-days.ts` y
  `ClockPort` con la fecha civil de Córdoba.
- Una sola regla de prescripción (`summarizePrescription`,
  `src/subsystems/cases/core/domain/prescription.ts:228`) para la causa, los
  tableros y el proceso diario: no puede haber divergencias.
- Autorización por causa en la entidad (`Case.assertCanBeOperatedBy` y
  afines, `case.entity.ts:543-591`), con 404 antes de 403 y RN11 respetada.
- Sesión sólida: refresh rotado y guardado como hash, revocación verificada en
  cada pedido, bloqueo progresivo de login con lock de fila.
- Errores uniformes, sin filtrar detalles internos, con id de correlación en
  el log, en el header y en la auditoría.
- 1782 tests unitarios en verde; integración contra PostgreSQL real con
  Testcontainers.

## Debilidades principales

- El proceso diario (RNF 5, el problema central del cliente) no tiene cron
  activo y falla en silencio (HB-01).
- Auditoría de negocio incompleta: login, usuarios, actos procesales, actos
  interruptivos, prescripción y calificaciones sin registro (HB-02).
- La sincronización de accesos a Drive y la conciliación diaria con Drive
  están prometidas por el contrato y no implementadas (HB-03, HB-10).
- El scope OAuth `drive.readonly` (restringido) contradice ADR-003 (HB-04).
- Sin CI, sin el linter de límites que la arquitectura dice que existe, sin
  respaldos, sin cabeceras de seguridad (HB-05, HB-06, HB-12).
- El cómputo de días hábiles no descuenta feriados ni feria judicial: es una
  decisión del equipo (D-73) que el estudio todavía no validó (HB-07).

## Riesgos más importantes

1. **Que un vencimiento no se avise y nadie se entere** (HB-01): no hay cron,
   el módulo de plazos se apaga solo si falta una variable, y el endpoint
   responde `200 OK` aunque Gmail falle.
2. **Que un usuario dado de baja conserve acceso a los documentos de las
   causas** en Drive (HB-03).
3. **Que no se pueda reconstruir quién cambió un estado procesal o la
   prescripción de una causa penal** (HB-02), en un sistema alcanzado por la
   Ley 25.326 y por el secreto profesional.
4. **Pérdida de datos** sin respaldo definido (HB-05).

## Respuestas a las preguntas del encargo

| Pregunta | Respuesta corta |
|---|---|
| ¿Qué tan bien está diseñado el backend? | Bien. Ver [03-PUNTUACIONES.md](03-PUNTUACIONES.md). |
| ¿La arquitectura modular y hexagonal está bien aplicada? | Sí, con dos excepciones menores no formalizadas (HB-17) y sin control automático (HB-06). |
| ¿Es seguro para información jurídica sensible? | La autenticación y el control de acceso, sí. La trazabilidad y los accesos a Drive, todavía no (HB-02, HB-03, HB-04). |
| ¿Las reglas de negocio están bien implementadas? | Están bien encapsuladas y testeadas. Varias requieren validación del equipo jurídico (HB-07). |
| ¿Las integraciones con Drive y Gmail son confiables? | Los adaptadores sí. Lo que falta es el disparo, la conciliación y la gestión de permisos (HB-01, HB-03, HB-10). |
| ¿Los errores se pueden diagnosticar? | Sí, salvo las fallas del proceso diario, que se registran pero no alertan. |
| ¿Los tests dan confianza suficiente? | Para el dominio, sí. Faltan integración de sesión, concurrencia y CI (HB-14, HB-06). |
| ¿Qué impide producción? | HB-01, HB-02, HB-03, HB-05, HB-06, HB-08 y la decisión de HB-04. |
| ¿Qué aporta valor real? | La etapa 1 de [09-HOJA_DE_RUTA.md](09-HOJA_DE_RUTA.md). |
| ¿Qué conviene preservar? | [07-DECISIONES_A_PRESERVAR.md](07-DECISIONES_A_PRESERVAR.md). |
| ¿Qué no vale la pena complejizar? | [11-CLASIFICACION_RECOMENDACIONES.md](11-CLASIFICACION_RECOMENDACIONES.md), grupo C. |
