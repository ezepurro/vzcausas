# 4. Hallazgos detallados

Ordenados por prioridad y, dentro de cada prioridad, por severidad.

| ID | Título | Severidad | Prioridad |
|---|---|---|---|
| [HB-01](#hb-01) | El proceso diario de avisos no tiene disparador activo y sus fallas son silenciosas | Alta | P1 |
| [HB-02](#hb-02) | La auditoría de negocio cubre 8 operaciones; faltan las más sensibles | Alta | P1 |
| [HB-03](#hb-03) | El acceso de los usuarios a la carpeta de Drive no se otorga ni se revoca | Alta | P1 |
| [HB-04](#hb-04) | El cliente OAuth pide `drive.readonly`, un scope restringido que ADR-003 dice que no se usa | Media | P1 |
| [HB-05](#hb-05) | No hay estrategia de respaldo ni despliegue productivo | Alta | P1 |
| [HB-06](#hb-06) | No hay CI ni linter de límites, y las dependencias locales no coinciden con el lockfile | Media | P1 |
| [HB-07](#hb-07) | Reglas temporales que requieren validación del equipo jurídico | Media | P1 (decisión) · P2 (código) |
| [HB-08](#hb-08) | Un secreto de ejemplo pasa la validación de arranque | Media | P1 |
| [HB-13](#hb-13) | Alcance comprometido todavía sin backend | Media | P1 |
| [HB-09](#hb-09) | Escrituras concurrentes sobre la causa sin control de concurrencia | Media | P2 |
| [HB-10](#hb-10) | La conciliación diaria con Drive que promete el contrato no existe | Media | P2 |
| [HB-11](#hb-11) | Dependencia con vulnerabilidad conocida en la carga de archivos | Media | P2 |
| [HB-14](#hb-14) | Huecos de testing en los adaptadores de seguridad y en la integración de `identity` | Media | P2 |
| [HB-12](#hb-12) | Archivos de Drive servidos con su tipo original e `inline` permitido, sin cabeceras de seguridad | Baja-media | P2 |
| [HB-15](#hb-15) | Documentación vigente que contradice al código | Baja | P2 |
| [HB-16](#hb-16) | Rotación del refresh token no atómica | Baja | P3 |
| [HB-17](#hb-17) | Excepciones a las reglas de dependencia sin formalizar | Baja | P3 |
| [HB-18](#hb-18) | Presentación del correo dentro de la capa de aplicación | Baja | P3 |
| [HB-19](#hb-19) | Riesgos operativos menores | Baja | P3 |
| [HB-20](#hb-20) | Conviven dos mecanismos de autorización | Baja | P3 |

---

## HB-01

### El proceso diario de avisos no tiene disparador activo y sus fallas son silenciosas

- **Dimensión:** Operación · Integraciones.
- **Severidad:** alta.
- **Prioridad:** P1.
- **Evidencia:**
  - `.github/workflows/deadlines-daily-run.yml:21-23`: el `schedule` está
    comentado; solo existe `workflow_dispatch`.
  - `.github/workflows/deadlines-daily-run.yml:33` llama a
    `${DEADLINES_API_URL}/internal/deadlines/daily-run`, pero la ruta real
    lleva el prefijo global: `/api/v1/internal/deadlines/daily-run`
    (`src/app.setup.ts:30`, confirmado por
    `test/subsystems/deadlines/daily-run.int.spec.ts:37`).
  - `src/app.module.ts:41-59` y `:111`: si falta cualquiera de cinco
    variables, `DeadlinesModule` no se importa y solo queda un `warn` al
    arrancar.
  - `src/subsystems/deadlines/core/application/use-cases/send-daily-notification-digest.use-case.ts:198-205`:
    si Gmail falla, se loguea y el endpoint responde `200` con
    `mailboxSent: false`; el `curl --fail` del workflow no lo detecta.
  - `src/subsystems/deadlines/core/domain/deadline-notice-kind.ts:29-31`
    (D-64): un plazo ya vencido no se avisa nunca.
- **Situación observada:** hecho comprobado: hoy nada ejecuta el proceso
  diario. Inferencia: si `DEADLINES_API_URL` se carga como "URL pública del
  backend", como dice el comentario del workflow, el pedido daría 404.
- **Problema:** es el requerimiento prioritario del cliente (Estudio Inicial
  §3.9 y §4; RNF 5). El riesgo R-01 de `ARQUITECTURA_BACKEND_V1.md` §8 se
  resolvió eligiendo la opción (c), pero no quedó operativo, y ninguna falla
  produce una alerta.
- **Impacto en VZ Causas:** un plazo de 3 días hábiles vence el jueves. Si el
  miércoles y el jueves Gmail rechaza el envío (por ejemplo, porque el refresh
  token fue revocado), nadie recibe el aviso, el workflow figura en verde y,
  desde el viernes, el plazo pasa a vencido y queda fuera del digest por D-64.
  La ventana de preaviso (1 a 3 días) cubre una corrida perdida, no varias.
- **Recomendación:**
  - Corregir la URL (o documentar que el secreto incluye `/api/v1`) y activar
    el cron cuando exista el despliegue.
  - Que el endpoint responda con error (por ejemplo `502`) si no pudo enviar a
    la casilla de gestión teniendo avisos pendientes, para que GitHub
    notifique la falla.
  - En producción, que la falta de las variables de `deadlines` impida
    arrancar; la carga condicional queda solo para `NODE_ENV=development`.
  - Usar la tabla `daily_job_runs`, que ya existe y no se usa, para registrar
    cada corrida y mostrar "último aviso enviado" en el tablero del
    administrador: una alerta visible sin infraestructura nueva.
- **Complejidad estimada:** baja.
- **Confianza:** alta (la de la URL, media: depende del valor del secreto).

---

## HB-02

### La auditoría de negocio cubre 8 operaciones; faltan las más sensibles

- **Dimensión:** Seguridad · Observabilidad · Privacidad.
- **Severidad:** alta.
- **Prioridad:** P1.
- **Evidencia:**
  - `AUDIT_TRAIL` solo se usa en: `deactivate-case.use-case.ts:76`,
    `update-case.use-case.ts:87`, `follow-client-rename.use-case.ts:61`,
    `update-procedural-act.use-case.ts:116`,
    `deactivate-procedural-act.use-case.ts:100`,
    `deactivate-client.use-case.ts:73`, `update-client.use-case.ts:70` y
    `update-lawyer.use-case.ts:81`. No hay otra escritura en `audit_log`.
  - Exigido y ausente según `docs/Backend-Architecture/AUDITORIA_Y_TRAZABILIDAD.md`
    §4: login exitoso y fallido
    (`src/subsystems/identity/core/application/use-cases/authenticate-user.use-case.ts:130`),
    alta, modificación y baja de usuarios, registro de acto procesal (que es
    lo que cambia el estado), registro de acto interruptivo, declaración de
    prescripción y baja de abogado.
  - Tampoco se audita
    `src/subsystems/legal-parameters/core/application/use-cases/update-legal-qualification.use-case.ts:46`,
    que cambia la prescripción de todas las causas penales con esa
    calificación (D-08).
  - `docs/Backend-Architecture/IMPLEMENTACION_AUTH.md:107` (Q-04) lo registra
    como deuda pendiente.
- **Situación observada:** hecho comprobado. Mitigación parcial: varias
  tablas guardan quién registró (`registeredByUserId`,
  `prescriptionRegisteredByUserId`, `deactivatedByUserId`), pero solo el
  último valor, sin historia.
- **Problema:** sin registro de quién inició sesión, quién creó usuarios o
  quién cambió una calificación, el control de acceso no se puede demostrar
  (lo dice el propio documento en su §1). En un estudio jurídico, además, es
  la prueba interna ante un reclamo.
- **Impacto en VZ Causas:** una secretaria cambia por error la calificación
  "Lesiones leves" de 24 a 12 meses. Todas las causas penales con esa
  calificación pasan a mostrar otra fecha de prescripción, el proceso diario
  puede mandar avisos de "prescribe hoy" y no queda registro de quién lo hizo
  ni cuándo.
- **Recomendación:** agregar la llamada a `AuditTrailPort` en los casos de uso
  de la lista, empezando por el login (éxito y fallo, con el usuario
  intentado y la IP en `metadata`), los usuarios, los actos procesales e
  interruptivos, la prescripción y las calificaciones. El mecanismo ya existe
  y es correcto: es trabajo mecánico, con un test por caso de uso. El acceso
  al detalle de causa (también listado en §4) conviene decidirlo con el
  cliente por el volumen que genera.
- **Complejidad estimada:** baja a media.
- **Confianza:** alta.

---

## HB-03

### El acceso de los usuarios a la carpeta de Drive no se otorga ni se revoca

- **Dimensión:** Seguridad · Integraciones · Privacidad.
- **Severidad:** alta.
- **Prioridad:** P1.
- **Evidencia:**
  - `docs/Api-Contract/API_CONTRACT_V6.md:633-650`: el alta, la modificación y
    la baja de usuarios comparten o quitan la carpeta raíz `VZ Causas`, y "el
    proceso diario vuelve a ajustar los accesos".
  - `prisma/schema.prisma:889-900`: existe `UserFolderAccess`, pero ningún
    archivo de `src/` lo lee ni lo escribe (búsqueda de `.userFolderAccess.`:
    0 resultados).
  - `src/subsystems/documents/infrastructure/storage/google-drive/google-drive-document-storage.adapter.ts`
    no llama a la API de permisos de Drive: sus operaciones (líneas 78 a 344)
    son de carpetas, archivos y exportación.
  - `docs/Api-Contract/DECISIONES.md` §4 no lo lista como pendiente.
- **Situación observada:** hecho comprobado: la funcionalidad no está
  implementada. Inferencia: el estudio tendrá que compartir la carpeta a mano,
  y dar de baja a un usuario en el sistema no le quita ese acceso.
- **Problema:** la baja de un usuario corta su sesión en la API de inmediato,
  pero no su acceso al lugar donde están los documentos de las causas. El
  contrato promete lo contrario.
- **Impacto en VZ Causas:** un abogado que deja el estudio sigue pudiendo
  abrir, desde su Gmail personal, los escritos y documentos de todas las
  causas. Es un riesgo directo para el secreto profesional.
- **Recomendación:** implementar el puerto de permisos en `documents` (crear y
  borrar un permiso de lector o editor sobre la carpeta principal) y
  registrar el estado en `user_folder_access`, con reintento en el proceso
  diario según D-83 y C-23. Mientras tanto, dejar escrito en el procedimiento
  de baja que el acceso a Drive se quita a mano.
- **Complejidad estimada:** media.
- **Confianza:** alta.

---

## HB-04

### El cliente OAuth pide `drive.readonly`, un scope restringido que ADR-003 dice que no se usa

- **Dimensión:** Seguridad · Integraciones.
- **Severidad:** media.
- **Prioridad:** P1.
- **Evidencia:**
  - `scripts/google-authorize.ts:18-24`: pide `drive.file`, `drive.readonly`
    y `gmail.send`.
  - `docs/Backend-Architecture/ADR-003_GOOGLE_DRIVE.md:44` clasifica
    `drive.readonly` como restringido, y `:347` afirma que el permiso pedido
    "es el mínimo y no sensible: no requiere verificación de Google".
  - `docs/Api-Contract/DECISIONES.md` §4, impacto de V5: "Sumar
    `drive.readonly`" (C-24, D-100). La decisión existe; el ADR no se
    actualizó.
- **Situación observada:** hecho comprobado. El código limita lo que expone:
  `CaseDocument.isIn(folderId)`
  (`src/subsystems/documents/core/domain/entities/case-document.entity.ts:147`)
  impide descargar archivos que no estén en la carpeta de la causa.
- **Problema:** un único refresh token, guardado como variable de entorno, da
  lectura de todo el Drive de la cuenta de gestión y permite enviar correo en
  su nombre. Además, según la política de Google (no verificado en la
  consola), un scope restringido en una app publicada exige verificación; sin
  ella, la pantalla de consentimiento muestra advertencias y tiene límites.
- **Impacto en VZ Causas:** si se filtra el `.env` del servidor, lo expuesto
  no son "las carpetas de la app" sino todo el Drive de la casilla de gestión
  del estudio.
- **Recomendación:** decidirlo explícitamente con el equipo y actualizar
  ADR-003. Alternativas a evaluar: leer los archivos subidos a mano con
  `drive.file` mediante el selector de Google (el usuario los abre con la
  app), o aceptar el scope restringido y planificar la verificación. En
  cualquier caso, tratar el refresh token como el secreto más valioso del
  sistema: rotación documentada y acceso mínimo al panel del hosting.
- **Complejidad estimada:** media.
- **Confianza:** alta sobre la contradicción; media sobre las consecuencias de
  la política de Google.

---

## HB-05

### No hay estrategia de respaldo ni despliegue productivo

- **Dimensión:** Operación · Persistencia.
- **Severidad:** alta.
- **Prioridad:** P1.
- **Evidencia:** ningún documento ni script menciona respaldo o restauración
  (búsqueda de `backup`, `pg_dump` y "respaldo" en
  `docs/Backend-Architecture`, `README.md`, `docker/` y `Makefile`: sin
  resultados). `README.md:217`: "no hay todavía imágenes ni compose de
  producción". RNF 10 pide disponibilidad 24/7 y R-01 sigue abierto.
- **Situación observada:** hecho comprobado en el repositorio; la
  configuración del hosting no es verificable.
- **Problema:** la base es la única copia de las causas, los actos y las
  fechas. Drive guarda documentos, no el estado procesal.
- **Impacto en VZ Causas:** una base gratuita borrada, vencida o corrupta
  significa perder el registro de plazos de 100 a 150 causas, sin forma de
  reconstruirlo.
- **Recomendación:** antes de cargar datos reales, elegir un hosting de base
  con respaldo automático, o programar un `pg_dump` diario cifrado a una
  ubicación del estudio, y **probar una restauración** al menos una vez.
  Documentarlo en una página corta.
- **Complejidad estimada:** baja.
- **Confianza:** alta.

---

## HB-06

### No hay CI ni linter de límites, y las dependencias locales no coinciden con el lockfile

- **Dimensión:** Operación · Arquitectura · Testing.
- **Severidad:** media.
- **Prioridad:** P1.
- **Evidencia:**
  - `.github/workflows/` contiene solo `deadlines-daily-run.yml`: nada compila
    ni corre tests en cada PR.
  - No hay configuración de ESLint en `backend/` ni script `lint` en
    `package.json`. `ARQUITECTURA_BACKEND_V1.md` §5.4 afirma que "la build
    falla si se viola" la regla de límites.
  - `package-lock.json` fija `@nestjs/platform-express` 11.2.8 y `multer`
    2.4.0; en `node_modules` están 11.1.1 y 1.4.5-lts.2.
- **Situación observada:** hecho comprobado. Los tests que corrí (y los que
  corre quien tenga ese `node_modules`) usan versiones distintas de las que
  instalaría producción con `npm ci`.
- **Problema:** la regla de `.claude/CLAUDE.md` "merge a `develop` con
  unitarios e integración en verde" depende de la disciplina manual. Con siete
  integrantes trabajando en paralelo, es lo primero que se rompe.
- **Impacto en VZ Causas:** un import indebido entre subsistemas o una
  regresión en el cómputo de plazos puede llegar a `develop` sin que nadie lo
  note.
- **Recomendación:** un workflow de GitHub Actions con `npm ci`,
  `tsc --noEmit`, `npm test` y `npm run test:int` (Testcontainers funciona en
  los runners de Ubuntu). Después, una regla de límites con
  `eslint-plugin-boundaries` o `dependency-cruiser`. Pedir a todos `npm ci`
  después de cada cambio del lockfile.
- **Complejidad estimada:** baja.
- **Confianza:** alta.

---

## HB-07

### Reglas temporales que requieren validación del equipo jurídico

- **Dimensión:** Dominio.
- **Severidad:** media.
- **Prioridad:** P1 para la decisión, P2 para el código.
- **Evidencia:**
  - **Días hábiles:** `src/subsystems/cases/core/domain/business-days.ts:7-10`
    excluye solo sábados y domingos; `addBusinessDays` está en `:27`. Es D-73
    (`docs/Api-Contract/DECISIONES.md:139`), "definido por el equipo", no por
    el estudio. El Estudio Inicial §3.9 habla de "30 días hábiles judiciales"
    (Ley 7182, art. 8).
  - **Prescripción:** `prescription.ts:91-106` aplica los mismos actos
    interruptivos a todas las calificaciones de la causa y no modela la
    suspensión. El delito continuo depende de que el usuario cargue la fecha
    de cese como `offenseDate` (Estudio Inicial §3.9, art. 63 CP).
  - **Plazo de la calificación:**
    `src/subsystems/legal-parameters/core/domain/entities/legal-qualification.ts:130-136`
    admite cualquier entero mayor o igual a 1 mes; el Estudio Inicial cita el
    art. 62 CP (entre 2 y 12 años).
  - **Renovación del acto lesivo** (amparo, tracto sucesivo):
    `src/subsystems/cases/core/domain/value-objects/case/harmful-act.vo.ts:58-65`
    usa un período fijo de `renewalDays` corridos; una liquidación mensual no
    cae cada 30 días.
  - **Columna obsoleta:** `offenses.prescription_date` se guarda y nadie la
    lee (QL-05, `docs/Backend-Architecture/IMPLEMENTACION_CALIFICACIONES.md:81`).
- **Situación observada:** hecho comprobado sobre el comportamiento. No afirmo
  que sea jurídicamente incorrecto: lo tiene que confirmar el estudio.
- **Problema:** sin feriados ni feria judicial, el vencimiento calculado cae
  antes que el real (el error es conservador). En enero, con feria judicial (a
  confirmar para Córdoba), los plazos aparecerán vencidos semanas antes y, por
  D-64, ya no se avisarán. El riesgo práctico es que los abogados dejen de
  confiar en el sistema y vuelvan a depender de la memoria individual.
- **Impacto en VZ Causas:** un acto notificado el 20/12 con 5 días hábiles
  muestra vencimiento el 27/12, aunque el plazo legal corra recién en
  febrero.
- **Recomendación:** una reunión corta con los socios, con una lista cerrada
  de preguntas:
  1. ¿Qué feriados y qué períodos de feria judicial cuentan como inhábiles?
  2. ¿Se considera el plazo de gracia de las primeras horas del día hábil
     siguiente?
  3. ¿Qué pasa con un plazo en días corridos que vence en un día inhábil?
  4. ¿Un acto interruptivo alcanza a todas las calificaciones de la causa?
  5. ¿Qué rango de meses es válido para una calificación?
  6. ¿Con qué periodicidad se renueva un acto lesivo de tracto sucesivo?

  Si aprueban un calendario, lo mínimo es una tabla de días inhábiles en
  `legal-parameters` leída por `BusinessDaysDeadlineCalculatorAdapter`; la
  forma del contrato no cambia. Eliminar o recalcular `prescription_date` para
  que nadie la use por error (eliminarla lleva migración).
- **Complejidad estimada:** baja para la decisión, media para el calendario.
- **Confianza:** alta sobre el comportamiento; las consecuencias jurídicas
  requieren validación profesional.

---

## HB-08

### Un secreto de ejemplo pasa la validación de arranque

- **Dimensión:** Seguridad · Configuración.
- **Severidad:** media.
- **Prioridad:** P1.
- **Evidencia:** `.env.example:18` trae
  `JWT_ACCESS_SECRET=change-me-to-32-random-bytes-min`, que mide exactamente
  32 bytes, el mínimo que exige
  `src/subsystems/identity/infrastructure/external/jwt-token-issuer.adapter.ts:12`
  y `:45`. `INTERNAL_TRIGGER_SECRET=change-me` (`.env.example:229`) no tiene
  largo mínimo (`internal-trigger.guard.ts`). `BCRYPT_COST` acepta desde 4
  (`bcrypt-password-hasher.adapter.ts:6`).
- **Situación observada:** hecho comprobado. Riesgo potencial: depende de que
  alguien copie el ejemplo al desplegar.
- **Problema:** con el secreto de ejemplo, cualquiera que lea el repositorio
  puede firmar tokens. El guard de JWT igual exige una sesión vigente en la
  base (`access-token-verifier.adapter.ts:107-115`), lo que limita el abuso a
  `sid` válidos, pero el secreto deja de proteger.
- **Impacto en VZ Causas:** es un error de despliegue habitual en equipos que
  recién empiezan.
- **Recomendación:** con `NODE_ENV=production`, rechazar al arrancar los
  valores del ejemplo, exigir 32 bytes también para `INTERNAL_TRIGGER_SECRET`
  y un costo de bcrypt de al menos 10.
- **Complejidad estimada:** baja.
- **Confianza:** alta.

---

## HB-09

### Escrituras concurrentes sobre la causa sin control de concurrencia

- **Dimensión:** Dominio · Persistencia.
- **Severidad:** media.
- **Prioridad:** P2.
- **Evidencia:**
  `src/subsystems/cases/core/application/use-cases/procedural-act/register-procedural-act.use-case.ts:45`
  carga la causa fuera de la transacción y decide en memoria si el acto pasa a
  ser el vigente;
  `src/subsystems/cases/infrastructure/persistence/prisma/prisma-case.repository.ts:283-294`
  (`saveCurrentAct`) actualiza sin condición. En cambio,
  `saveDeclaredPrescription` (`:304`) sí usa un `UPDATE` condicional. Los
  `POST` de actos no tienen clave de idempotencia.
- **Situación observada:** riesgo potencial, no reproducido.
- **Problema:** dos operaciones simultáneas sobre la misma causa pueden dejar
  el estado denormalizado en desacuerdo con D-14 (manda el acto más
  reciente). Un doble clic registra dos actos iguales.
- **Impacto en VZ Causas:** el administrador marca la causa como prescripta
  mientras el responsable registra un acto; `saveCurrentAct` puede pisar el
  estado "Prescripta" con el nuevo.
- **Recomendación:** agregar al `UPDATE` de `saveCurrentAct` una condición
  sobre lo que se leyó (por ejemplo, el `updatedAt` o el
  `currentProceduralActId` previos) y responder `409` si no coincide;
  deshabilitar el botón mientras se envía en el frontend. No hace falta un
  mecanismo de bloqueo genérico.
- **Complejidad estimada:** baja.
- **Confianza:** media.

---

## HB-10

### La conciliación diaria con Drive que promete el contrato no existe

- **Dimensión:** Integraciones.
- **Severidad:** media.
- **Prioridad:** P2.
- **Evidencia:** el contrato y D-104 dicen que el proceso diario corrige
  nombres, ubicaciones y archivos pendientes de papelera cuando Drive falló.
  `src/subsystems/deadlines/infrastructure/http/internal/daily-run.controller.ts:57-84`
  solo detecta plazos y prescripciones. `SyncCaseFolder` se invoca únicamente
  desde los listeners de eventos (`case-modified.listener.ts`,
  `case-deactivated.listener.ts`). Las tablas `daily_job_runs` y
  `monthly_report_snapshots` no se usan en `src/`. Los eventos son en memoria
  y sin outbox (`src/shared/infrastructure/events/in-memory-event-publisher.adapter.ts:23`,
  ADR-005).
- **Situación observada:** inferencia a partir de la búsqueda de referencias.
- **Problema:** si Drive no responde al renombrar una causa, o el proceso se
  reinicia entre el commit y el listener, el desajuste queda para siempre.
  Para la carpeta inicial existe el reintento manual
  (`POST /cases/{caseId}/folder`).
- **Impacto en VZ Causas:** carpetas con carátulas viejas o todavía bajo el
  abogado anterior, que confunden a quien busca documentos desde Drive.
- **Recomendación:** sumar al proceso diario un paso que recorra las causas
  con carpeta desincronizada y los archivos pendientes de papelera,
  reutilizando `SyncCaseFolder`. No hace falta un outbox: con esta
  conciliación, perder un evento solo retrasa la corrección un día.
- **Complejidad estimada:** media.
- **Confianza:** media.

---

## HB-11

### Dependencia con vulnerabilidad conocida en la carga de archivos

- **Dimensión:** Seguridad (cadena de suministro).
- **Severidad:** media.
- **Prioridad:** P2.
- **Evidencia:** `npm audit --omit=dev` (ejecutado): `multer` 2.0.0 a 2.4.0,
  severidad alta, GHSA-q7qp-rjg7-q26m, a través de
  `@nestjs/platform-express`. Se usa en
  `src/subsystems/documents/infrastructure/http/controllers/document-templates.controller.ts:66`
  y `:142`. `docs/Backend-Architecture/IMPLEMENTACION_AUTH.md:34` (D-14)
  aceptó la deuda "hasta que entre al scope alguna funcionalidad que reciba
  archivos": esa condición ya se cumplió.
- **Situación observada:** hecho comprobado sobre la versión. Inferencia
  sobre la explotabilidad: el aviso se refiere a un `fileFilter` asíncrono, el
  proyecto no usa `fileFilter` y el endpoint exige autenticación.
- **Problema:** la deuda aceptada en D-14 quedó sin revisar cuando cambió su
  condición.
- **Impacto en VZ Causas:** bajo hoy; crece si alguien agrega un `fileFilter`.
- **Recomendación:** aplicar la actualización que npm informa disponible sin
  `--force`, correr las suites y cerrar D-14. Con CI (HB-06), sumar
  `npm audit --omit=dev --audit-level=high` como paso informativo.
- **Complejidad estimada:** baja.
- **Confianza:** media.

---

## HB-12

### Archivos de Drive servidos con su tipo original e `inline` permitido, sin cabeceras de seguridad

- **Dimensión:** Seguridad.
- **Severidad:** baja-media.
- **Prioridad:** P2.
- **Evidencia:**
  `src/subsystems/cases/infrastructure/http/controllers/case-documents.controller.ts:41-53`
  acepta `?disposition=inline` y responde con `file.mimeType`, que viene de
  Drive
  (`src/subsystems/documents/core/application/use-cases/download-folder-document.use-case.ts:58`).
  No hay `helmet` ni cabeceras como `X-Content-Type-Options` o
  `Content-Security-Policy`, y Express envía `X-Powered-By` (`src/main.ts` no
  lo deshabilita).
- **Situación observada:** riesgo potencial. Un HTML o SVG subido a mano a la
  carpeta de la causa se serviría como `text/html` inline. La explotación
  directa está limitada porque la descarga exige el header `Authorization` y
  no se abre por navegación; depende de cómo el frontend muestre el blob.
- **Problema:** el backend confía en el tipo de un archivo que cualquier
  persona con acceso a la carpeta puede subir.
- **Impacto en VZ Causas:** bajo mientras el frontend descargue como archivo;
  mayor si en algún momento previsualiza documentos en la misma página.
- **Recomendación:** permitir `inline` solo para `application/pdf` y para
  imágenes rasterizadas, forzar `attachment` en el resto y agregar `helmet()`
  con su configuración por defecto (una línea en `main.ts`).
- **Complejidad estimada:** baja.
- **Confianza:** media.

---

## HB-13

### Alcance comprometido todavía sin backend

- **Dimensión:** Dominio · Alcance.
- **Severidad:** media.
- **Prioridad:** P1.
- **Evidencia:** `src/subsystems/people/infrastructure/http/controllers/lawyer.controller.ts`
  no tiene `@Delete` (HU15, con la reasignación de D-140 que resuelve P-05).
  No existen `/reports/monthly` ni su PDF (HU43, V6); el Plan de Proyecto §5
  pide reportes por abogado y por fuero. La tasa judicial quedó como un
  booleano `courtFeePaid` (`docs/Api-Contract/DECISIONES.md:269`), y el aviso
  de tasas que menciona el Estudio Inicial §4 no está en el digest.
- **Situación observada:** hecho comprobado. No es un defecto sino el estado
  de avance de V6, salvo la tasa, que es una decisión de alcance a confirmar
  con el cliente.
- **Problema:** RN3 (toda causa tiene un responsable) no se puede sostener sin
  baja de abogado con reasignación.
- **Impacto en VZ Causas:** cuando un abogado deje el estudio, sus causas
  quedan con un responsable que ya no opera.
- **Recomendación:** priorizar `DELETE /lawyers` antes que el reporte mensual,
  porque protege un invariante. Confirmar con el cliente que el booleano de
  tasa alcanza para RN10.
- **Complejidad estimada:** media.
- **Confianza:** alta.

---

## HB-14

### Huecos de testing en los adaptadores de seguridad y en la integración de `identity`

- **Dimensión:** Testing.
- **Severidad:** media.
- **Prioridad:** P2.
- **Evidencia:** `src/subsystems/identity/infrastructure/persistence/prisma/prisma-login-throttle.adapter.ts`
  (SQL crudo con `FOR UPDATE`) y `prisma-refresh-token-store.adapter.ts` no
  tienen spec unitario ni de integración. `identity` tiene una sola suite de
  integración (`test/subsystems/identity/deactivate-user.int.spec.ts`): el
  login, el refresh, el bloqueo, el alta y la modificación de usuarios y el
  cambio de contraseña se prueban solo con fakes. La prueba de humo de 401
  (`test/smoke/app.int.spec.ts:37-95`) no incluye `/users`, `/auth/logout` ni
  `/auth/password`.
- **Situación observada:** hecho comprobado.
- **Problema:** son justamente las piezas donde un error no se ve con fakes:
  SQL crudo, bloqueo de filas y rotación de tokens.
- **Impacto en VZ Causas:** una regresión en el bloqueo de login o en la
  rotación de sesiones llegaría a producción sin aviso.
- **Recomendación:** una suite de integración de sesión que cubra login
  correcto e incorrecto, bloqueo al quinto intento, rotación del refresh,
  reutilización que revoca la familia, inactividad y cambio de contraseña.
  Sumar las rutas que faltan a la prueba de humo.
- **Complejidad estimada:** media.
- **Confianza:** alta.

---

## HB-15

### Documentación vigente que contradice al código

- **Dimensión:** Sostenibilidad.
- **Severidad:** baja.
- **Prioridad:** P2.
- **Evidencia:** ver
  [12-CONTRADICCIONES_DOCUMENTALES.md](12-CONTRADICCIONES_DOCUMENTALES.md).
  Por ejemplo: `.claude/CLAUDE.md:98` describe el esquema en Sprint 3 con el
  SAC `@unique`; `PENDIENTE_DEFINICION.md` mantiene P-02 y P-04 como
  pendientes, aunque D-73 y D-12 los resolvieron; la arquitectura promete un
  linter y variables SMTP que no existen.
- **Situación observada:** hecho comprobado.
- **Problema:** con un equipo en formación que trabaja guiado por estos
  documentos, y con herramientas de IA que los leen como fuente de verdad, una
  referencia vieja produce decisiones equivocadas.
- **Impacto en VZ Causas:** retrabajo y decisiones tomadas sobre un estado que
  ya no existe.
- **Recomendación:** una pasada de una tarde para corregir las entradas de la
  lista. No hace falta reescribir nada.
- **Complejidad estimada:** baja.
- **Confianza:** alta.

---

## HB-16

### Rotación del refresh token no atómica

- **Dimensión:** Seguridad.
- **Severidad:** baja.
- **Prioridad:** P3.
- **Evidencia:**
  `src/subsystems/identity/core/application/use-cases/refresh-session.use-case.ts:109-186`
  busca, valida, emite el token nuevo y después revoca el anterior;
  `prisma-refresh-token-store.adapter.ts:152-158` revoca con `updateMany` sin
  verificar cuántas filas cambió.
- **Situación observada:** riesgo potencial: dos refresh simultáneos con el
  mismo token pueden prosperar los dos, y la detección de reutilización
  (`refresh-session.use-case.ts:116-124`) no se dispara.
- **Problema:** la detección de robo de token tiene una ventana en la que no
  actúa.
- **Impacto en VZ Causas:** bajo; requiere robar la cookie `httpOnly` primero.
- **Recomendación:** revocar primero con un
  `UPDATE ... WHERE revoked_at IS NULL` y continuar solo si afectó una fila.
  Antes de tratarlo como reutilización, contemplar el caso benigno de dos
  pestañas que renuevan a la vez.
- **Complejidad estimada:** baja.
- **Confianza:** media.

---

## HB-17

### Excepciones a las reglas de dependencia sin formalizar

- **Dimensión:** Arquitectura.
- **Severidad:** baja.
- **Prioridad:** P3.
- **Evidencia:** `src/subsystems/cases/core/domain/ports/events/*.event.ts:1`,
  `src/subsystems/documents/core/domain/ports/events/*.event.ts:1` y varios
  casos de uso importan `@shared/infrastructure/events/*`: el puerto
  `EventPublisher` y el tipo `IntegrationEvent` viven en `infrastructure`
  aunque son código puro.
  `src/subsystems/reporting/core/application/use-cases/dashboard-shared.ts:1-2`
  importa `businessDaysRemaining` y `summarizePrescription` del dominio de
  `cases`, contra la regla 5 de `ARQUITECTURA_BACKEND_V1.md` §5.4 y contra
  ADR-002 ("reporting no tiene dominio").
- **Situación observada:** hecho comprobado. La importación de `reporting` es
  deliberada y correcta en el fondo: es lo que garantiza que el tablero y la
  causa calculen lo mismo.
- **Problema:** una regla de linter escrita al pie de la letra la marcaría
  como violación, y un integrante nuevo no sabría si es un error o una
  excepción.
- **Impacto en VZ Causas:** bajo.
- **Recomendación:** mover `event-publisher.port.ts` e `integration-event.ts`
  a `shared/domain`. Documentar en ADR-002 que `reporting` puede importar
  funciones puras del dominio de `cases`, para que la regla de HB-06 la admita
  explícitamente.
- **Complejidad estimada:** baja.
- **Confianza:** alta.

---

## HB-18

### Presentación del correo dentro de la capa de aplicación

- **Dimensión:** Calidad de código.
- **Severidad:** baja.
- **Prioridad:** P3.
- **Evidencia:**
  `src/subsystems/deadlines/core/application/use-cases/send-daily-notification-digest.use-case.ts:54-79`
  (colores) y `:319-465` (HTML): unas 200 de sus 477 líneas son plantilla de
  correo.
- **Situación observada:** hecho comprobado.
- **Problema:** mezcla la orquestación (qué se avisa, a quién, idempotencia)
  con el formato. Cambiar el diseño del mail obliga a tocar el caso de uso y
  sus tests.
- **Impacto en VZ Causas:** bajo.
- **Recomendación:** extraer un `DigestRenderer` a `deadlines/infrastructure`
  detrás de un puerto chico. No es urgente.
- **Complejidad estimada:** baja.
- **Confianza:** alta.

---

## HB-19

### Riesgos operativos menores

- **Dimensión:** Operación · Privacidad · Rendimiento.
- **Severidad:** baja.
- **Prioridad:** P3.
- **Evidencia:**
  - **Proxy:** sin `TRUST_PROXY` en un hosting con proxy, todo el tráfico
    comparte una IP y el límite por IP pasa a ser global (`src/main.ts:39-42`).
    Está documentado; conviene que figure en la lista de despliegue.
  - **Datos en logs:** `src/shared/infrastructure/http/domain-error.filter.ts:96`
    loguea el `err.message` de cualquier excepción no controlada; los errores
    de validación de Prisma incluyen los argumentos de la consulta (nombres,
    DNI). Riesgo potencial.
  - **Memoria:** las descargas, las conversiones y el armado del expediente
    trabajan con `Buffer` completos. En un plan con poca RAM, un expediente
    grande podría agotar la memoria. No medido.
  - **Correlation id:** se acepta el que manda el cliente (hasta 128
    caracteres, `src/shared/infrastructure/http/correlation-id.middleware.ts:19`)
    y se guarda en `audit_log`. Aceptable, pero no sirve como evidencia de
    origen.
- **Situación observada:** riesgos potenciales.
- **Problema:** cada uno es menor; juntos son la lista de cosas que se olvidan
  al desplegar.
- **Impacto en VZ Causas:** bajo.
- **Recomendación:** una lista de verificación de despliegue de una página;
  loguear solo el nombre y el código de las excepciones de Prisma; medir una
  vez el expediente más pesado.
- **Complejidad estimada:** baja.
- **Confianza:** media.

---

## HB-20

### Conviven dos mecanismos de autorización

- **Dimensión:** Seguridad · Mantenibilidad.
- **Severidad:** baja.
- **Prioridad:** P3.
- **Evidencia:** usuarios, abogados, clientes, calificaciones y estados usan
  permisos de base con `@RequirePermissions`. Causas, documentos, modelos y
  tableros comparan nombres de rol en el dominio
  (`src/subsystems/cases/core/domain/entities/case/case.entity.ts:35-37`,
  `src/subsystems/documents/core/domain/entities/document-template.entity.ts:15`,
  `src/subsystems/reporting/core/application/use-cases/get-administrator-dashboard.use-case.ts:21`).
  `prisma/seed.ts:76-95` da a `LAWYER` y a `SECRETARY` el mismo conjunto de
  permisos y reescribe la matriz en cada despliegue.
- **Situación observada:** verifiqué que el resultado coincide con la tabla de
  autorización del contrato (§4, "Operación de la causa"). No es una
  vulnerabilidad.
- **Problema:** para saber quién puede hacer algo hay que mirar dos lugares, y
  la tabla de permisos sugiere una configurabilidad que no existe (el seed la
  pisa).
- **Impacto en VZ Causas:** bajo.
- **Recomendación:** documentar en un solo lugar la matriz efectiva (rol por
  operación) y mantenerla. No unificar los mecanismos ahora: los dos funcionan
  y cambiar uno arriesga regresiones.
- **Complejidad estimada:** baja.
- **Confianza:** alta.
