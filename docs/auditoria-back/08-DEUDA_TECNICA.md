# 8. Deuda técnica

Clasificada por impacto y urgencia. El detalle está en el hallazgo indicado.

| Deuda | Impacto | Urgencia | Hallazgo |
|---|---|---|---|
| Auditoría de negocio incompleta | Alto | Antes de producción | [HB-02](04-HALLAZGOS.md#hb-02) |
| Accesos de usuarios y conciliación con Drive | Alto | Antes de producción | [HB-03](04-HALLAZGOS.md#hb-03), [HB-10](04-HALLAZGOS.md#hb-10) |
| Proceso diario no operativo | Alto | Antes de producción | [HB-01](04-HALLAZGOS.md#hb-01) |
| Sin respaldo de la base | Alto | Antes de cargar datos reales | [HB-05](04-HALLAZGOS.md#hb-05) |
| CI, linter de límites, lockfile | Medio | Inmediata (es barata) | [HB-06](04-HALLAZGOS.md#hb-06) |
| Calendario judicial (P-02, D-73) | Medio | Decisión antes de producción | [HB-07](04-HALLAZGOS.md#hb-07) |
| D-14 (`multer`) sin revisar | Medio | Corto plazo | [HB-11](04-HALLAZGOS.md#hb-11) |
| Concurrencia en la causa y en el refresh | Medio-bajo | Corto plazo | [HB-09](04-HALLAZGOS.md#hb-09), [HB-16](04-HALLAZGOS.md#hb-16) |
| Columna `offenses.prescription_date` sin uso | Bajo | Mediano plazo | [HB-07](04-HALLAZGOS.md#hb-07) |
| Comentarios extensos y documentación desactualizada | Medio (incorporación de gente) | Mediano plazo | [HB-15](04-HALLAZGOS.md#hb-15) |
| Puertos de eventos en `shared/infrastructure`; excepción de `reporting` sin documentar | Bajo | Junto con el linter | [HB-17](04-HALLAZGOS.md#hb-17) |
| Entidad `Case` de 974 líneas | Bajo | Solo si sigue creciendo | — |
| Render del correo en el caso de uso | Bajo | Baja | [HB-18](04-HALLAZGOS.md#hb-18) |
| Dos mecanismos de autorización sin matriz única documentada | Bajo | Baja | [HB-20](04-HALLAZGOS.md#hb-20) |
