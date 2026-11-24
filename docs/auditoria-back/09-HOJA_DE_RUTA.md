# 9. Hoja de ruta recomendada

Ordenada por etapas. Dentro de cada etapa, el orden de la tabla es el
sugerido.

## Etapa 1 · Problemas bloqueantes para producción

| Acción | Problema que resuelve | Beneficio esperado | Prioridad | Complejidad | Depende de |
|---|---|---|---|---|---|
| CI con `tsc`, unitarios e integración; `npm ci` para todos | HB-06 | Ninguna regresión llega a `develop` sin verse | P1 | Baja | — |
| Proceso diario operativo: URL corregida, error si falla el envío, módulo obligatorio en producción, registro en `daily_job_runs` | HB-01 | Los avisos salen, y si no salen alguien se entera | P1 | Baja | Despliegue |
| Auditoría de login, usuarios, actos, prescripción y calificaciones | HB-02 | Trazabilidad exigible por la Ley 25.326 | P1 | Baja-media | — |
| Respaldo de la base con una restauración probada | HB-05 | No perder el registro de plazos | P1 | Baja | Elección de hosting |
| Rechazo de secretos de ejemplo en producción | HB-08 | Evitar un despliegue con un secreto público | P1 | Baja | — |
| Decisión documentada sobre `drive.readonly` | HB-04 | Alcance OAuth conocido y aceptado | P1 | Media | — |
| Accesos a Drive por usuario (o, mientras tanto, procedimiento manual escrito) | HB-03 | Que una baja corte también el acceso a los documentos | P1 | Media | HB-04 |

## Etapa 2 · Seguridad y confiabilidad

| Acción | Problema que resuelve | Beneficio esperado | Prioridad | Complejidad | Depende de |
|---|---|---|---|---|---|
| Validación jurídica de las reglas temporales y, si se aprueba, tabla de días inhábiles | HB-07 | Vencimientos que los abogados puedan creer | P1/P2 | Baja-media | Reunión con los socios |
| `DELETE /lawyers` con reasignación | HB-13 | Sostener RN3 cuando alguien deja el estudio | P1 | Media | — |
| Actualizar `multer`; `helmet`; `inline` solo para PDF e imágenes | HB-11, HB-12 | Cerrar los avisos conocidos con poco esfuerzo | P2 | Baja | HB-06 |
| Escritura condicional en `saveCurrentAct` | HB-09 | Estado de la causa consistente ante operaciones simultáneas | P2 | Baja | — |
| Conciliación diaria con Drive | HB-10 | Carpetas que se corrigen solas después de una falla | P2 | Media | HB-01 |
| Suite de integración de sesión | HB-14 | Confianza en login, bloqueo y refresh | P2 | Media | HB-06 |

## Etapa 3 · Mantenibilidad y calidad general

| Acción | Problema que resuelve | Beneficio esperado | Prioridad | Complejidad | Depende de |
|---|---|---|---|---|---|
| Corregir la documentación de [12-CONTRADICCIONES_DOCUMENTALES.md](12-CONTRADICCIONES_DOCUMENTALES.md) | HB-15 | Documentos en los que se puede confiar | P2 | Baja | — |
| Regla de límites en el linter; mover los puertos de eventos a `shared/domain`; formalizar la excepción de `reporting` | HB-17 | Arquitectura que se defiende sola | P3 | Baja | HB-06 |
| Rotación atómica del refresh | HB-16 | Detección de reutilización sin ventana | P3 | Baja | HB-14 |
| Extraer el render del correo; matriz de autorización en un solo documento | HB-18, HB-20 | Cambios de formato y de permisos más simples | P3 | Baja | — |
| Lista de verificación de despliegue (proxy, secretos, logs) | HB-19 | Menos errores de configuración | P3 | Baja | — |

## Etapa 4 · Mejoras que solo se justifican si el sistema evoluciona

| Acción | Cuándo se justifica |
|---|---|
| Outbox para los eventos de integración | Si aparecen consumidores que no toleran perder un evento |
| Google Workspace con unidad compartida | Si crece el uso de Drive o hace falta que los archivos sean del estudio y no de cada abogado |
| Streaming de archivos | Si los expedientes superan lo que la memoria del hosting tolera |
| Log centralizado externo | Si hay más de una instancia; implica transferir datos fuera del país |
