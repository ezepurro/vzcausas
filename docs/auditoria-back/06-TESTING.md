# 6. Evaluación del testing

## Tests existentes

- **Unitarios:** 160 archivos `src/**/*.spec.ts`, al lado del código.
- **Integración:** 28 archivos `test/**/*.int.spec.ts` contra PostgreSQL real
  con Testcontainers, más una prueba de humo (`test/smoke/app.int.spec.ts`).
  Por subsistema: `cases` 14, `deadlines` 3, `documents` 3, `people` 3,
  `legal-parameters` 2, `identity` 1, `reporting` 1.
- **Carga:** no existen. Tampoco hay requisitos de rendimiento definidos.

## Verificaciones ejecutadas

| Verificación | Comando | Resultado |
|---|---|---|
| Tipos | `npx tsc --noEmit -p tsconfig.json` | **Ejecutada y aprobada** (exit 0) |
| Unitarios | `npx jest` | **Ejecutada y aprobada**: 160 suites, 1782 tests, 17 s. Corrió contra el `node_modules` local, desincronizado del lockfile (HB-06) |
| Integración y humo | `npm run test:int` | **Bloqueada por el entorno**: Docker Desktop no estaba corriendo y Testcontainers no pudo levantar PostgreSQL |
| Dependencias | `npm audit --omit=dev` | **Ejecutada con hallazgos**: 2 avisos altos (`multer`, HB-11) |
| Linter y formato | — | **No ejecutada**: no hay ESLint configurado y Prettier no está entre las dependencias |
| Carga | — | **No existe** |

## Cobertura de reglas críticas

| Regla | Cobertura | Comentario |
|---|---|---|
| Prescripción y actos interruptivos (RN7, RN8) | Buena | `prescription.spec.ts` (30 casos) más las suites de integración de prescripción, actos interruptivos y proceso diario |
| Cómputo de plazos (RN5, RN6) | Buena | `business-days.spec.ts`, el adaptador de cálculo y el registro y la modificación de actos. Por P-02, los tests pasan sobre una regla incompleta a propósito |
| Transiciones de estado (D-14, D-99, D-124) | Buena | Suites de registro, modificación y anulación de actos |
| Autorización por causa (D-110) | Buena | 16 suites de integración verifican respuestas 403 |
| Notificaciones e idempotencia | Buena | Tres suites de `deadlines`. Falta el caso de dos corridas simultáneas |
| Sesión, bloqueo y refresh | Parcial | Solo unitarios con fakes; los adaptadores con SQL crudo no tienen test (HB-14) |
| Drive real | Manual | El arnés fuerza `InMemoryDocumentStorage`; la integración real se prueba a mano. Es razonable; conviene una lista de verificación por release |
| Concurrencia | Ausente | Ningún test de escrituras simultáneas (HB-09, HB-16) |

## Calidad de las pruebas

Las aserciones verifican en el mismo test el estado que quedó en la base y la
forma exacta del contrato. El reloj es inyectable, así que las reglas
temporales no dependen de la fecha en que se corre, y los servicios externos
tienen fakes explícitos. Es una estrategia madura para el tamaño del equipo.

## Comportamientos sin pruebas suficientes

1. Bloqueo progresivo de login contra la base real (`FOR UPDATE`).
2. Rotación del refresh token, reutilización y revocación por familia, contra
   la base real.
3. Escrituras concurrentes sobre la misma causa.
4. Dos ejecuciones simultáneas del proceso diario.
5. Las rutas `/users`, `/auth/logout` y `/auth/password` en la prueba de humo
   de 401.

## Recomendaciones

- CI que corra unitarios e integración en cada PR (HB-06). Es lo que más
  confianza agrega por unidad de esfuerzo.
- Una suite de integración de sesión (HB-14).
- Un test de concurrencia para `saveCurrentAct` cuando se agregue la
  escritura condicional (HB-09).
- Sobre carga: a esta escala (unas 150 causas y 9 usuarios) no conviene
  inventar umbrales. Si el estudio pide un tiempo de respuesta, se mide
  entonces. Lo único que vale la pena medir antes de producción es la memoria
  al generar el expediente más pesado (HB-19).
