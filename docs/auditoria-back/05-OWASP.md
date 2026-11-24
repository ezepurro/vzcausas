# 5. OWASP Top 10

Versión usada: **OWASP Top 10:2025**, la última publicada que conozco. No
verifiqué en línea si salió una edición posterior a noviembre de 2025.

Las verificaciones fueron estáticas (lectura de código y de configuración)
más `npm audit`. No hubo pruebas dinámicas contra un servidor en ejecución.

| Categoría | Estado | Qué se verificó y evidencia | Recomendación |
|---|---|---|---|
| A01 Broken Access Control | Parcialmente mitigado | Guard JWT global con excepción explícita `@Public()`, usada solo en login, refresh, health y el disparo interno (este último con secreto comparado en tiempo constante). Permisos y reglas por causa en el backend, no en la interfaz; 404 antes de 403; descarga limitada a la carpeta de la causa (`case-document.entity.ts:147`). Falla la revocación del acceso a Drive. | HB-03 |
| A02 Security Misconfiguration | Parcialmente mitigado | CORS con lista explícita y credenciales; cookie `httpOnly` con `Path=/api/v1/auth` y validación de coherencia entre SameSite y Secure. Sin cabeceras de seguridad, `X-Powered-By` visible, secreto de ejemplo aceptado. | HB-08, HB-12 |
| A03 Software Supply Chain Failures | Parcialmente mitigado | Lockfile presente; `bcryptjs` elegido para evitar dependencias nativas (D-13). `multer` con aviso alto, sin CI ni auditoría automática, `node_modules` desincronizado. | HB-06, HB-11 |
| A04 Cryptographic Failures | Mitigado | bcrypt con costo configurable y límite de 72 bytes en la entidad (`user.entity.ts:16`); refresh tokens guardados como SHA-256 (`prisma-refresh-token-store.adapter.ts:22-24`); HS256 fijado al firmar y al verificar. HTTPS depende del hosting (no verificable). | Exigir costo mínimo 10 en producción (HB-08) |
| A05 Injection | Mitigado | Prisma con consultas parametrizadas; los `$queryRaw` usan plantillas etiquetadas y no hay `$queryRawUnsafe`. Consultas a Drive escapadas (`escapeQueryValue`). HTML del correo escapado. `ValidationPipe` con `whitelist` y `forbidNonWhitelisted`. | Mantener |
| A06 Insecure Design | Parcialmente mitigado | Diseño de sesión, bloqueo y autorización sólido. Debilidades de diseño: alcance OAuth amplio con un único token, ausencia de conciliación y de alertas. | HB-01, HB-04, HB-10 |
| A07 Authentication Failures | Mitigado | Bloqueo progresivo por usuario más IP y por usuario, con lock de fila; mismo error para usuario inexistente o inactivo (D-18); rotación de refresh con detección de reutilización; inactividad de 30 minutos; revocación al cambiar la contraseña. Riesgo menor de carrera. | HB-14, HB-16 |
| A08 Software or Data Integrity Failures | Parcialmente mitigado | `audit_log` de solo inserción por trigger; CHECKs de coherencia. Sin control de concurrencia en `saveCurrentAct`. | HB-09 |
| A09 Security Logging and Alerting Failures | **Vulnerable** | Sin auditoría de login ni de usuarios, ni de cambios de estado y de prescripción; sin alerta ante fallas del proceso diario. | HB-02, HB-01 |
| A10 Mishandling of Exceptional Conditions | Mitigado | Filtro global que no expone el stack; Drive no hace fallar la operación (D-60, D-83, D-104); timeouts y reintentos clasificados; listeners async con try/catch. Excepción: la falla silenciosa del digest. | HB-01 |

## Otros controles revisados

- **SSRF:** no hay URLs controladas por el usuario hacia las que el servidor
  haga pedidos; los ids de Drive se usan como parámetros de la API de Google.
- **CSRF:** los endpoints con efecto exigen `Authorization: Bearer`. El único
  que usa la cookie (`POST /auth/refresh`) solo rota la sesión de la propia
  víctima, y su respuesta no es legible desde otro origen por CORS.
- **IDOR / BOLA:** todas las causas son visibles para todo el estudio (RN11),
  así que no hay recursos de otro dueño que proteger. Las operaciones sí se
  restringen por responsable o por rol en la entidad, y los documentos se
  validan contra la carpeta de la causa.
- **Rate limiting:** límite por IP en toda la API y uno más estricto en login
  y refresh; ver HB-19 sobre `TRUST_PROXY`.
- **Gestión de secretos:** variables de entorno validadas al arranque; `.env`
  fuera del control de versiones (comprobado con `git ls-files`).
