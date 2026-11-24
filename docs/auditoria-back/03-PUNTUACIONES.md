# 3. Puntuaciones por dimensión

Escala de 1 a 10: 1-2 crítico, 3-4 deficiente, 5-6 aceptable con
limitaciones, 7-8 bueno, 9 muy bueno, 10 excelente.

Las puntuaciones **no se promedian**. La valoración global se arma con el peso
de riesgo: seguridad, operación e integraciones pesan más que la calidad del
código, porque son las que hoy impiden una puesta en producción segura.

| Dimensión | Puntaje | Justificación | Para subir un nivel |
|---|:-:|---|---|
| 5.1 Arquitectura y modularidad | **8** | Hexágono real: el dominio no importa NestJS ni Prisma, y los puertos los declara el consumidor. Violaciones menores: los puertos de eventos están en `shared/infrastructure` y `reporting/core` importa dominio de `cases`. Ningún linter hace cumplir las reglas. | Regla de límites automática en CI; formalizar la excepción de `reporting` (HB-06, HB-17). |
| 5.2 Dominio y reglas de negocio | **7** | Invariantes en las entidades, fechas civiles con `ClockPort`, prescripción y plazos puros y documentados. Pendientes: calendario judicial, validación jurídica de varias reglas y control de concurrencia en la causa. | Calendario de días inhábiles y validación jurídica de los casos borde (HB-07, HB-09). |
| 5.3 Calidad de código | **7** | TypeScript `strict`, nombres claros, casos de uso cortos. En contra: el 29 % de las líneas son comentarios (11 053 de 38 673), útiles para la trazabilidad pero pesados de mantener; la entidad `Case` tiene 974 líneas; el HTML del correo está dentro de un caso de uso. | Comentarios más cortos, centrados en el porqué; extraer el render del correo (HB-18). |
| 5.4 Seguridad | **6** | Autenticación y control de acceso bien hechos y verificados en el backend. Fallan la auditoría, la revocación de acceso a Drive, el alcance OAuth, las cabeceras de seguridad y la detección de secretos de ejemplo. | Cerrar HB-02, HB-03, HB-04, HB-08 y HB-11. |
| 5.5 Manejo de errores | **8** | Jerarquía `DomainError`, un filtro global, 500 sin detalle, 502 para servicios externos, traducción de `P2002` en los repositorios que la necesitan. | Idempotencia en las altas por `POST` y alertas para las fallas que hoy se tragan (HB-01, HB-09). |
| 5.6 Logging y observabilidad | **5** | El log técnico está muy bien resuelto (pino en JSON, sin query string ni cuerpos, id de correlación). La auditoría de negocio es parcial y no hay alerta cuando fallan el proceso diario o Gmail. | Completar la auditoría (HB-02) y una alerta mínima del proceso diario (HB-01). |
| 5.7 Persistencia | **8** | Integridad referencial con `Restrict`, índices parciales, `NULLS NOT DISTINCT`, trigger de solo inserción en `audit_log`, CHECKs de coherencia. Falta control de concurrencia en algunas escrituras de la causa y queda una columna obsoleta (`offenses.prescription_date`). | Escrituras condicionales en la causa (HB-09). |
| 5.8 Integraciones Drive y Gmail | **6** | Adaptadores con timeout, reintentos clasificados, detección de `invalid_grant` y escapado de consultas. Faltan los permisos de los usuarios, la conciliación diaria y un disparador real; el alcance OAuth es mayor al documentado; un único refresh token es punto único de falla. | HB-03, HB-10 y la decisión de HB-04. |
| 5.9 Testing | **7** | Cobertura densa de las reglas críticas y de la autorización. Huecos en los adaptadores de seguridad con SQL crudo, en la integración de `identity` y en concurrencia; ningún CI los corre. | CI con unitarios e integración; los tests de HB-14. |
| 5.10 Rendimiento | **7** | Proporcional a la escala: ordenamiento en memoria de unas 150 causas, consultas por id. Evaluación estática, sin mediciones. Los archivos se manejan enteros en memoria. | Medir el expediente más pesado en el hosting elegido (HB-19). |
| 5.11 Configuración, despliegue y operación | **4** | Validación del entorno al arranque y Dockerfile multietapa con usuario no root. Sin CI, sin despliegue productivo, sin respaldo, con el cron comentado, un módulo que se apaga en silencio y dependencias locales desincronizadas del lockfile. | La etapa 1 de [09-HOJA_DE_RUTA.md](09-HOJA_DE_RUTA.md). |
| 5.12 Privacidad y protección de información | **5** | Logs sin datos personales en query ni cuerpos, RN11 aplicada, descargas limitadas a la carpeta de la causa. En contra: trazabilidad incompleta, accesos de Drive sin gestionar y ninguna política de retención documentada. | HB-02, HB-03 y una política de retención validada legalmente. |
| 5.13 Experiencia de desarrollo y sostenibilidad | **7** | Moldes de caso de uso y de test, `Makefile` completo, decisiones trazables (D-xx). En contra: documentación muy voluminosa (el contrato tiene 10 659 líneas) con referencias viejas que contradicen al código. | Corregir [12-CONTRADICCIONES_DOCUMENTALES.md](12-CONTRADICCIONES_DOCUMENTALES.md) y fijar un índice corto de documentos vigentes. |

## Aspectos positivos y deficiencias por dimensión

El detalle de cada deficiencia está en [04-HALLAZGOS.md](04-HALLAZGOS.md) y el
de los aspectos positivos en
[07-DECISIONES_A_PRESERVAR.md](07-DECISIONES_A_PRESERVAR.md). Ninguna
dimensión quedó como no evaluable, pero 5.10 y 5.11 se evaluaron solo de
forma estática: no hay despliegue ni mediciones.
