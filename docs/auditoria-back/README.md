# Auditoría del backend — VZ Causas

Auditoría técnica integral del backend, hecha en modo **solo lectura** el
16/11/2026 sobre la rama `backend-audit`, commit `8313619`. No se modificó
código ni configuración: lo que sigue describe el estado de ese commit.

Fuentes de referencia: `docs/domain/VZ Causas - Estudio Inicial V1.5.pdf`,
`docs/domain/VZ Causas - Plan de Proyecto V1.5.pdf`,
`docs/Api-Contract/API_CONTRACT_V6.md`, `docs/Api-Contract/DECISIONES.md` y
`docs/Backend-Architecture/`.

**Para leer una sola cosa: [01-RESUMEN_EJECUTIVO.md](01-RESUMEN_EJECUTIVO.md).**
Para saber qué hacer y en qué orden:
[09-HOJA_DE_RUTA.md](09-HOJA_DE_RUTA.md).

| Archivo | Qué es |
|---|---|
| [01-RESUMEN_EJECUTIVO.md](01-RESUMEN_EJECUTIVO.md) | Diagnóstico, madurez, fortalezas, debilidades, riesgos y preparación para producción |
| [02-MAPA_ARQUITECTURA.md](02-MAPA_ARQUITECTURA.md) | Arquitectura real: subsistemas, dependencias, flujo de ejecución, integraciones y persistencia |
| [03-PUNTUACIONES.md](03-PUNTUACIONES.md) | Puntaje de 1 a 10 por dimensión, con justificación y qué falta para el siguiente nivel |
| [04-HALLAZGOS.md](04-HALLAZGOS.md) | Los 20 hallazgos (HB-01 a HB-20) con evidencia, impacto y recomendación |
| [05-OWASP.md](05-OWASP.md) | Resultado por categoría del OWASP Top 10:2025 |
| [06-TESTING.md](06-TESTING.md) | Verificaciones ejecutadas, resultados y cobertura de las reglas críticas |
| [07-DECISIONES_A_PRESERVAR.md](07-DECISIONES_A_PRESERVAR.md) | Lo que está bien y no hay que romper al mejorar |
| [08-DEUDA_TECNICA.md](08-DEUDA_TECNICA.md) | Deuda clasificada por impacto y urgencia |
| [09-HOJA_DE_RUTA.md](09-HOJA_DE_RUTA.md) | Acciones en cuatro etapas, con prioridad, complejidad y dependencias |
| [10-NO_VERIFICABLE.md](10-NO_VERIFICABLE.md) | Lo que no se pudo comprobar y por qué |
| [11-CLASIFICACION_RECOMENDACIONES.md](11-CLASIFICACION_RECOMENDACIONES.md) | Recomendaciones en tres grupos: corregir, mejorar, no hacer todavía |
| [12-CONTRADICCIONES_DOCUMENTALES.md](12-CONTRADICCIONES_DOCUMENTALES.md) | Documentos que contradicen al código o entre sí, sin resolver |

## Convenciones

- **Identificadores.** Los hallazgos se numeran `HB-01` a `HB-20` (hallazgo de
  backend) para no confundirlos con los `H-xx` de `docs/auditoria-front`.
- **Rutas.** Las rutas de código son relativas a `backend/`, salvo las que
  empiezan con `docs/`, `.github/` o `.claude/`, que son relativas a la raíz
  del repositorio.
- **Tipo de evidencia.** Cada afirmación se marca como:
  - **Hecho comprobado**: leído en el código o reproducido con un comando.
  - **Inferencia**: conclusión razonable a partir de evidencia.
  - **Riesgo potencial**: situación posible, no reproducida.
  - **No verificable**: no se pudo inspeccionar con los medios disponibles.
- **Severidad**: crítica, alta, media o baja. **Prioridad**: P0 (inmediata),
  P1 (antes de producción o de seguir ampliando), P2 (corto o mediano plazo),
  P3 (conveniente, no urgente).

## Comandos ejecutados

`npx tsc --noEmit -p tsconfig.json`, `npx jest`, `npm audit --omit=dev`,
`npm ls` y búsquedas sobre el código. Los tests de integración no se
ejecutaron: Docker no estaba disponible (ver [06-TESTING.md](06-TESTING.md)).
No se crearon ramas ni commits, y no se leyeron los valores de `.env`.
