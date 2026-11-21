# 12. Contradicciones documentales

Se listan **sin resolver**: corresponde al equipo decidir qué lado se corrige.
Las de documentos internos se pueden cerrar en una tarde (HB-15); las que
involucran al Estudio Inicial o al contrato requieren una decisión.

| Documento | Dice | El código o el contrato dicen |
|---|---|---|
| `.claude/CLAUDE.md:98`, "Estado del esquema" | Sprint 3 aplicado; el SAC con `@unique` en `schema.prisma:350`; V5 requiere migración | Hay migraciones de Sprint 4 y 5; el SAC usa el índice parcial `cases_sac_number_active_key` (`backend/prisma/migrations/20261031195859_sprint4_manual_constraints/migration.sql:3-5`) |
| `.claude/CLAUDE.md:90` | `summarizePrescription` está en `prescription.ts:169` | Está en `prescription.ts:228` |
| `docs/Backend-Architecture/PENDIENTE_DEFINICION.md` y `.claude/CLAUDE.md` | P-02 y P-04 están pendientes | Los resolvieron D-73 (`docs/Api-Contract/DECISIONES.md:139`) y D-12 (`:172`), y el código los implementa |
| `docs/Backend-Architecture/ARQUITECTURA_BACKEND_V1.md` §5.4 | Un linter de límites hace fallar la build | No hay linter configurado |
| `docs/Backend-Architecture/ARQUITECTURA_BACKEND_V1.md` §7.6 | Variables `SMTP_*` y `GOOGLE_DRIVE_CREDENTIALS` | Se usa la API de Gmail y el cliente OAuth compartido (`GOOGLE_OAUTH_*`) |
| `docs/Backend-Architecture/AUDITORIA_Y_TRAZABILIDAD.md` §5 | Existe la tabla `case_status_history` | No existe; la línea de vida se arma desde `procedural_acts` |
| `docs/Backend-Architecture/ADR-003_GOOGLE_DRIVE.md:347` | El permiso pedido es el mínimo y no sensible | También se pide `drive.readonly`, restringido (`backend/scripts/google-authorize.ts:18-24`) |
| `docs/Backend-Architecture/IMPLEMENTACION_AUTH.md:34` (D-14) | Ninguna funcionalidad recibe archivos | `POST` y `PATCH /document-templates` reciben archivos |
| `backend/test/README.md:30` | El contrato vigente es V5 | Es V6 |
| Estudio Inicial V1.5, RN2 | "Cada causa se identifica unívocamente por el número de SAC" | El SAC es opcional (D-16, modificada por D-33; `docs/Api-Contract/API_CONTRACT_V6.md:3615`) |
| Estudio Inicial V1.5, RN10 y §4 | Registrar aportes y tasas; notificar el vencimiento de las tasas judiciales | Solo hay un booleano `courtFeePaid` y no hay aviso (`docs/Api-Contract/DECISIONES.md:269`) |
| `docs/Api-Contract/API_CONTRACT_V6.md:633-650` | El alta y la baja de usuarios comparten o quitan la carpeta en Drive | No está implementado y no figura como pendiente en `docs/Api-Contract/DECISIONES.md` §4 |
