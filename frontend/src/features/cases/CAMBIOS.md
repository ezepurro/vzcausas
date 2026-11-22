# Causas — registro de cambios

Cambios sobre las pantallas de causas que no salen del prototipo ni del
contrato.

---

## 2026-11-19 — Los filtros del listado se conservan

**Pedido:** Luciano Cipolla. Elegir un filtro, entrar a una causa y volver
obligaba a elegirlo de nuevo: los filtros vivían en el estado de
`CasesPage`, que se pierde al salir de la pantalla.

**Ahora:** la búsqueda, el fuero, el responsable, el estado, "Solo con plazo
por vencer" y la página van en la URL
(`/causas?responsable=3&fuero=CRIMINAL&pagina=2`), con
`hooks/useCaseFilters.ts`, el molde de `dashboard/hooks/useDashboardFilters`.
Sobreviven a la flecha del detalle, al atrás del navegador y a recargar. Un
valor que no se entiende se ignora. Escribe con `replace`: tocar un filtro no
suma una entrada al historial. Las reglas de siempre siguen: cada cambio
vuelve a la página 1, y "Limpiar filtros" deja el buscador como está.

**Cómo vuelve cada camino** (decisión de Luciano Cipolla):

| Desde | Al listado |
|---|---|
| Flecha del detalle, atrás del navegador | Con los filtros |
| Miga "Causas" del detalle, de "Registrar acto procesal" y de "Generar expediente"; y al dar de baja la causa | Con los filtros: el último listado de la pestaña (`utils/casesListPath.ts`, en `sessionStorage`) |
| "Causas" del menú lateral | Limpio, para empezar de cero (como Inicio, CA-41.7) |

Tests: `components/cases/CasesPage.test.tsx` ("filtros que se conservan") y
`unit/cases/casesListPath.test.ts`.

## 2026-11-19 — Causa huérfana (D-143) y cambio de responsable en la línea de vida (D-147)

Revisión de V6 del 16/11/2026 y del 17/11/2026 (`feat/orphan-cases` del
backend). Una causa **huérfana** quedó sin abogado responsable al dar de baja
a su abogado (V6 §4, "Causa huérfana"): `responsibleLawyer` en `null` y
`orphanedAt`. El contrato fija los datos y los permisos; la pantalla no está
en el prototipo, y esto es lo que se decidió (Luciano Cipolla):

- **"Sin asignar"** donde va el nombre del responsable: encabezado, tabla y
  tarjeta de la carpeta (`responsibleLabel`, `UNASSIGNED_LABEL`).
- **Aviso en el detalle**, arriba de la barra de prescripción: "Esta causa no
  tiene abogado responsable desde el …. Sus plazos y su prescripción siguen
  corriendo.", con "Asignar responsable" para quien la opera. Desde el
  22/11/2026 el aviso va sin recuadro ni fondo amarillo (solo el texto), y
  "Asignar responsable" abre un diálogo propio con sólo el select del
  abogado (`AssignResponsibleModal`), no todo "Modificar causa": guarda con
  `PATCH /cases/{caseId}` y sólo `responsibleLawyerId`, con el aviso
  "Responsable asignado. El cambio queda asentado con usuario y fecha.".
  Desde "Modificar causa" también se puede reasignar.
- **Quién la opera** (V6 §4): la modifican, la reasignan y la dan de baja el
  Administrador y la Secretaría (`caseOperation`, sin cambios). **Sus actos,
  procesales e interruptivos, sólo el Administrador**, aunque no tenga ficha
  de abogado: acción `cases.actOnOrphanCase` en `ACTION_ACCESS`, combinada en
  `canActOnCase`. Ningún abogado, ni el que la llevaba. Es la única excepción
  a D-30. Las notas de los botones deshabilitados lo dicen (`caseActors`):
  "En una causa sin responsable, solo el Administrador registra actos.".
- **"Modificar causa"** de una huérfana arranca con el responsable vacío y la
  opción "Seleccionar responsable…" (sólo ahí: sin ella el navegador
  mostraba elegido al primer abogado). Si se cambia otro dato, pide elegir
  uno: `PATCH` con `responsibleLawyerId: null` es `400`. Sin tocar nada,
  cierra sin validar, como siempre (CA-19.2).
- **Filtro "Sin asignar"** en "Todos los responsables" del listado: manda
  `unassigned=true` (`utils/responsibleFilter.ts`). Como sale del mismo
  select, nunca viaja junto con `responsibleLawyerId`, que daría `400`.
- **Línea de vida (D-147):** cada cambio de responsable es una entrada
  `RESPONSIBLE_LAWYER_CHANGE`: "Cambio de abogado responsable", "Quedó sin
  abogado responsable" o "Se le asignó abogado responsable", con "De … a …",
  la etiqueta "Por la baja de un abogado" si vino de ahí, y quién lo hizo.
  No mueve el estado. En una causa sin actos sigue "Registrar el primer
  acto", con los cambios debajo.

**Fuera de alcance:** los tableros no cuentan las huérfanas (C-49, abierto):
el mock las deja afuera, como el backend.

Tests: `components/cases/CaseDetailPage.orphan.test.tsx`,
`components/cases/CaseDetailPage.responsibleChange.test.tsx`, el filtro en
`components/cases/CasesPage.test.tsx` y la huérfana en
`components/proceedings/RegisterProceduralActPage.test.tsx`. El mock no trae
huérfanas entre sus semillas: cada test la arma con `orphanCase`
(`tests/setup/orphan.ts`).

## 2026-11-16 — Expediente y carpeta en segundo plano

**Pedido:** devolución de los profesores: mejorar la espera de lo que tarda.
Acordado en el equipo (Facundo Fiorani): generar el expediente (HU25) y
crear o reintentar la carpeta en Drive (HU39) pasan a ser **tareas en
segundo plano**. Sin cambios de contrato ni de backend: usa los mismos
endpoints. "Registrar causa" queda como estaba, porque sus errores (SAC
repetido, datos inválidos) se corrigen en el formulario.

**Antes:** mientras se generaba el expediente, salir de la pantalla pedía
confirmación ("Quedarme" / "Salir igual", entrada del 03/11/2026). Quien
salía, o creaba la carpeta y se iba, no se enteraba de cómo terminaba.

**Ahora:**

- **Se puede salir.** Al generar o crear la carpeta aparece una tarjeta abajo
  a la derecha ("Generando expediente", "Creando carpeta en Drive") que sigue
  en cualquier pantalla. Al terminar, "Carpeta creada" con "Abrir en Drive" y
  "Ver causa"; si falla, el mensaje del servidor. Queda hasta que se cierra;
  mientras corre no se cierra.
- **"Expediente listo" lleva al diálogo de siempre.** Su botón "Ver
  expediente" abre "Generar expediente" con el diálogo "Expediente generado"
  ya abierto (`ReadyCaseFile` en el `state` de la navegación), como si la
  persona se hubiera quedado esperando: ahí se descarga o se imprime. Pedido
  de Facundo Fiorani al probarlo: con sólo "Descargar" en la tarjeta no se
  podía imprimir. La tarjeta se cierra al tocarlo, y el `state` se borra al
  leerlo para que "Atrás" no vuelva a abrir el diálogo. Llegando así, la
  pantalla anterior no es la causa (es el tablero, Clientes…): "Volver a la
  causa" va a `/causas/{caseId}` reemplazando esta pantalla, en lugar de
  volver atrás como en el camino normal. Después de un F5 el
  renglón de datos no dice las partes ("Versión 2 · 561 KB"): la lista de
  documentos no las informa.
- **Si la persona sigue en la pantalla**, el resultado lo muestra la pantalla
  como antes (el diálogo "Expediente generado", la tarjeta "Carpeta en
  Drive") y la tarjeta de la tarea se saca. Se queda si no llegó respuesta o
  si la carpeta sigue `CREATING`: ahí sigue preguntando.
- **Sobrevive al F5.** Las tareas se guardan en `sessionStorage`, con el id
  del usuario, como los borradores. Al volver a cargar, la tarjeta pregunta
  al servidor sin repetir el pedido: el expediente, buscando en
  `GET /cases/{caseId}/documents` una versión mayor que la que había al
  pedirlo (no se compara por hora: los relojes pueden no coincidir); la
  carpeta, con `folder.status` de `GET /cases/{caseId}`. Pregunta cada 4 s
  el primer medio minuto y después cada 15 s, porque leer los documentos lee
  Drive (`backgroundTaskTiming.ts`). A los 3 minutos sin saberlo, "El
  expediente está demorando" / "La carpeta está demorando", con qué hacer.
- **Que no parezca trabada** (Facundo lo vio con el mock, donde el expediente
  de antes del F5 no aparece nunca): mientras corre, la tarjeta muestra
  cuánto lleva ("Hace 1 min"); después del F5 se puede cerrar con la ×
  (mientras espera la respuesta de su pedido, no); y "Generar expediente"
  avisa si hay uno de esa causa en preparación, para no generar dos
  (`PENDING_CASE_FILE_MESSAGE`).
- **Textos para abogados**, revisados con Facundo: dicen qué está pasando y
  qué hacer, no cómo funciona por dentro ("Puede tardar unos minutos: te
  avisamos acá cuando esté listo", "Ya está en la documentación de la
  causa"). Lo mismo el aviso al cerrar sesión.
- **Sin respuesta no se da por fallido**: el servidor pudo haberlo hecho. El
  aviso fijo de "Resultado" (`UNCONFIRMED_CASE_FILE_MESSAGE`) sigue igual.
- **Cerrar sesión** con una tarea en curso lo avisa en la confirmación. Salir
  a pedido borra las tareas guardadas; una sesión vencida las conserva.
- **Cerrar o recargar la pestaña** con una tarea en curso muestra el aviso
  del navegador (`beforeunload`), ahora para las dos tareas.
- **No se avisa dos veces.** `useCreateCaseFile` y `useCreateCaseFolder`
  llevan `meta.backgroundTask`, y `leftBehindErrors` no les suma su aviso
  genérico: ya lo dice la tarjeta.

**Dónde vive.** Lo general, en `src/app/`: `providers/BackgroundTasksProvider`
(con `BackgroundTasksContext`, `backgroundTaskStorage` y
`backgroundTaskTiming`), `layouts/BackgroundTaskTray` (las tarjetas, dentro de
`AppLayout`) y `tasks.ts`, que carga los manejadores con `import()`. Lo de la
causa, en `api/caseTasks.ts` (`CASE_FILE_TASK`, `CASE_FOLDER_TASK`, publicados
en el `index.ts`): cómo leer la respuesta, cómo preguntar y qué dice cada
tarjeta. `shared/hooks/useStillShowing` dice si la pantalla sigue en esa
causa cuando llega la respuesta. `CaseFileReadyModal` recibe un
`ReadyCaseFile` (`readyCaseFileFromResponse`, `readyCaseFileMeta`,
`readyCaseFileFromState` en `utils/caseFile.ts`) en lugar de la respuesta
entera, porque desde la tarjeta no siempre está.

**Límite conocido:** si la persona cierra la pestaña o la sesión y el
expediente falla, no se entera: el contrato no guarda el estado de un pedido
en curso. Hace falta el backend (un trabajo con `202 Accepted`), que quedó
afuera por costo.

Tests: `components/app/BackgroundTasks.test.tsx` (la tarjeta, "Ver
expediente" hasta el diálogo, el F5, el abandono por tiempo, otro usuario, el
cierre de sesión); `components/cases/GenerateCaseFilePage.test.tsx` ("se
puede salir mientras genera…" y "si sigue en la pantalla…", que reemplazan a
"si se intenta salir…" y "Salir igual…", y "llegando desde la tarjeta…");
`unit/cases/caseFile.test.ts` ("sin las partes…" y el `state`); `components/cases/CaseDetailPage.folder.test.tsx`
("si se sale mientras se crea…" y la carpeta pendiente);
`components/shared/leftBehindErrors.test.tsx` ("una tarea en segundo plano no
se avisa dos veces"). El F5 real de punta a punta no se prueba con el mock:
su servidor vive en la página y se reinicia al recargar.

---

## 2026-11-14 — "Anular" un acto procesal (HU29, V6)

**Contrato:** `DELETE /cases/{caseId}/procedural-acts/{actId}` (V6 §3.8,
D-124). Cada acto procesal de la línea de vida suma **"Anular"**, junto a
"Modificar", con la misma regla: sólo el responsable actual (deshabilitado
para los demás, con la nota de la línea de vida, que pasa a decir "… modifica
y anula los actos procesales.") y nunca en una causa "Prescripta". Los actos
interruptivos no lo llevan.

**Dónde vive.** Todo en `cases` (acordado el 14/11/2026), como los actos
interruptivos: se anula desde el detalle, y `cases` no puede importar de
`proceedings`. `api/proceduralActs.api.ts` (`annulProceduralAct`),
`api/useAnnulProceduralAct.ts`, `components/AnnulProceduralActModal.tsx`,
`schemas/proceduralActAnnulment.schema.ts`,
`types/proceduralActAnnulment.ts` y `utils/toAnnulProceduralActBody.ts`.

**Textos que no son los del prototipo.** El prototipo dice que el acto "queda
asentado como anulado en el ciclo de vida", y D-124 lo descarta: el acto
desaparece. Se adaptaron (acordado el 14/11/2026):

| Dónde | Prototipo | Ahora |
|---|---|---|
| Nota del diálogo | "La baja es lógica: el acto queda asentado como anulado en el ciclo de vida, con el motivo y quién lo anuló. Si abría un plazo, el plazo se cierra." | "Se quita del ciclo de vida y la causa vuelve a su estado anterior." |
| Ayuda del motivo | "Queda asentado en el ciclo de vida." | "Queda asentado en el historial de la causa." |
| Aviso | "Acto anulado. Queda asentado en el ciclo de vida." | "Acto anulado. El estado de la causa se recalculó." (`info`) |

El título ("Anular acto procesal"), el subtítulo (estado · fecha), el campo
("Motivo de la anulación (opcional)", hasta 500) y el botón ("Anular acto")
son los del prototipo.

**Cómo se comporta.**

- El diálogo queda en "Guardando…" hasta que llegan la causa y la línea de
  vida nuevas (`refreshCaseAfterAct`, como el registro y la modificación): al
  cerrarse, el acto ya no está y el encabezado muestra el estado recalculado
  (CA-29.1, CA-29.3 a 29.5). No se navega: ya se está en el detalle.
- Un `400` del motivo va al campo. Un `403`, un `422` o un `404` se avisan con
  el texto del backend y cierran el diálogo; con el `404` (otro ya lo anuló)
  se vuelve a pedir la causa.
- Lo que `proceedings` cachea del acto (`proceduralActKeys.detail`) no se
  toca: `cases` no puede nombrar esa clave, y el acto anulado ya no se ofrece
  para abrirlo.

Tests: `components/cases/CaseDetailPage.annulAct.test.tsx`,
`unit/cases/proceduralActAnnulment.test.ts`, el caso nuevo de
`unit/contract/permissions.test.ts` y la nota de
`components/proceedings/RegisterProceduralActPage.edit.test.tsx`.

---

## 2026-11-08 — Prescripción declarada por calificación (D-113)

**Pedido:** del equipo. Cuando un delito prescribía, la única acción era
"Marcar prescripta" la causa entera, que la cerraba aunque siguiera por los
demás. Ahora la prescripción se declara **por calificación** (D-113, HU-33
revisada en Jira VZ-41; también VZ-39 y VZ-40).

**Lista "Calificaciones legales"** (`CaseQualifications`):

- Cada calificación sin declarar ofrece **"Marcar prescripta"**, con el
  nombre del delito en su nombre accesible ("Marcar prescripta: Amenazas…").
  Se puede declarar aunque el plazo calculado no se haya cumplido (CA-33.10).
  Deshabilitado para un abogado que no es el responsable; la Secretaría no lo
  ve (D-110, CA-33.2).
- Los rótulos cambiaron: **"Plazo cumplido"** (rojo) es lo que calcula el
  sistema y falta declarar; **"Prescripta el …"** es lo que declaró una
  persona. Antes del cambio decía "Prescribió el …" para el plazo cumplido.

**Botón de la causa:** pasa a decir **"Marcar toda la causa prescripta"**
(CA-33.16) y declara de una las calificaciones que faltan. El modal es el
mismo (`PrescriptionDeclarationModal`); con `qualificationName` cambia el
título ("Declarar prescripta la calificación"), la nota y el botón
("Declarar prescripta"). El aviso es "Calificación declarada prescripta.", o
el de la causa si era la última.

**Barra:** la principal es la más cercana a prescribir entre las no
declaradas. Debajo, **barras chicas** con las otras sin declarar que pasaron
el 70 % (CA-32.13): bronce las que corren, rojo con "Plazo cumplido · falta
declararla" las vencidas. Si todas las que faltan declarar vencieron, en lugar
de la barra: "Todos los delitos que faltan declarar cumplieron su plazo.".

**Línea de vida:** cada declaración es una entrada "Calificación declarada
prescripta", con el delito y la resolución. Al marcar la causa entera
aparecen también las de sus calificaciones, como devuelve el contrato.

**"Modificar causa"** (CA-33.18): una calificación declarada se muestra
fija en `LegalQualificationPicker` (`prescribedOn`): sin "Quitar", con la
fecha del hecho deshabilitada y la nota "Prescripta el …: no se quita ni se
cambia la fecha del hecho.". El servidor igual lo rechaza con `422`.

## 2026-11-08 — Prescripción por delito y "asignarme a mí"

**Pedido:** del equipo de front. Cuando un delito prescribe, la barra seguía
mostrándolo ("Plazo cumplido") en lugar del próximo, y el detalle no listaba
las calificaciones de la causa. Con el contrato de entonces, mostrar el
próximo obligaba al front a calcular su porcentaje y su alerta, que D-51
reserva al backend: por eso se sumó D-112 (cada calificación trae
`elapsedPercentage`, `alert` y `expired`).

**Barra de prescripción** (`CasePrescriptionBar`, `shownPrescription`). La
usan el detalle y "Registrar acto procesal", así muestran lo mismo:

- Mientras la que rige no prescribió, es `prescription`, como antes.
- Si ya prescribió, muestra la **próxima a prescribir**: la de menor
  vencimiento con `expired` en `false`, con sus valores tal como llegan. La
  nota dice "Ya prescribió 1 delito. Próximo a prescribir: …".
- Si todas las que faltan declarar cumplieron su plazo, no hay barra: "Todos
  los delitos que faltan declarar cumplieron su plazo.".
- En una causa ya marcada prescripta sigue la de `prescription`, como dato
  histórico (D-113), pero **en rojo y con "Prescripta el dd/mm/aaaa"** (la
  fecha de `prescriptionDeclaration`) en lugar de "Restan …" o "Plazo
  cumplido" (pedido del 09/11/2026). La declaración manda sobre el cálculo: si
  se declaró antes de que el plazo calculado se cumpliera (el tribunal computó
  distinto, o "Marcar toda la causa prescripta" con delitos que corrían), la
  causa cerrada mostraba "Restan 2 años" en azul. El porcentaje y las fechas
  siguen siendo los del backend: el front no los fuerza al 100 % (D-51). El
  backend sigue calculando contra hoy, así que el porcentaje de una causa
  cerrada sigue avanzando; congelarlo en la fecha de la declaración sería un
  cambio de contrato.
- `prescription` del backend no cambió (D-52): los tableros siguen mostrando el
  delito prescripto en "Alertas de prescripción" hasta que se marque la
  causa. La diferencia con el detalle es a propósito.

**"Calificaciones legales" en el encabezado** (`CaseQualifications`), sólo en
el penal y con al menos una calificación. No está en el prototipo. Va al pie
de la columna de datos del encabezado, debajo del instructor: ahí la columna
del estado procesal y los botones dejaba un hueco en blanco (pedido del
08/11/2026; antes era una tarjeta en el aside). Un renglón por delito, por
vencimiento: nombre, plazo y vencimiento, y una píldora "Prescribió el …"
(`danger`), "Próximo a prescribir" (`warn` desde el 70 %, si no `primary`) o
"Vigente". "Vigente" y no "Restan…": el "Restan…" ya está en la barra y
repetirlo confundía cuál es cuál. La fecha del hecho no va, para que el
renglón entre en una línea. El encabezado suma la prop `details` para
esto; "Registrar acto procesal" no la usa.

**"Asignarme a mí"** (`buildLawyerOptions`). En "Abogado responsable", del
alta y de "Modificar causa", la ficha de quien usa la pantalla va primero
con "(asignarme a mí)". No queda elegida sola. Sólo si es abogado y su
ficha está entre los vigentes que llegaron. En "Modificar causa", el
responsable actual que no está en la lista se agrega después de la ficha
propia.

---

## 2026-11-08 — El detalle y "Generar expediente" en el teléfono

**Pedido:** del equipo (Facundo Fiorani), dentro del repaso del responsive de
toda la aplicación (rama `refactor/front`). El listado de causas cambió por
`DataTable` (ver `SHARED.md`, "DataTable"); acá queda lo propio de causas.
Sólo debajo de 721 px; arriba nada cambia.

- **Encabezado de la causa:** los datos (tribunal, fuero, rol, responsable,
  instructor) van uno por renglón y sin las rayas que los separan. En fila,
  al partirse, las rayas quedaban colgando al principio o al final de un
  renglón.
- **Acciones del encabezado** ("Modificar causa", "Dar de baja") y de "Sobre
  la causa": se reparten el ancho, de 38 px de alto; el rótulo "Sobre la
  causa" va en su propio renglón.
- **"Generar expediente":** "↑", "↓" y "Quitar" de cada documento miden 36 px
  de alto; antes eran botones de 28 px, chicos para el dedo.
- **"Documentación":** "Abrir" y "Descargar" se reparten el renglón que ya
  tenían debajo del nombre.
- **Filtros del listado:** los tres desplegables, "Solo con plazo por vencer"
  y "Limpiar filtros" van plegados detrás de un botón "Filtros", al lado del
  buscador, que muestra cuántos hay aplicados. Apilados de a uno a todo el
  ancho tapaban la lista (pedido de Facundo Fiorani al revisar el celular).
  Es `CollapsibleFilters`, de `shared`; `CaseFilters` cuenta los aplicados.

### Archivos

| Archivo | Cambio |
|---|---|
| `src/styles/cases.css` | El bloque "teléfono" del encabezado y uno nuevo al final para los botones de "Generar expediente" y "Documentación" |
| `components/CaseFilters.tsx` | Envuelve los filtros en `CollapsibleFilters` y cuenta los aplicados |

### Verificación

En el navegador con los mocks, como `fvazquez`: el detalle de la causa 1,
"Registrar acto procesal" de la 4 y "Generar expediente" de la 1, a 375 px y
1100 px, sin scroll horizontal.

---

## 2026-11-03 — Generar expediente: la espera y el corte por tiempo (HU25)

**Pedido:** de Luciano Cipolla, al probar contra el backend: generar el
expediente tarda mucho y la pantalla no lo explica.

**Antes:** mientras se generaba, sólo el botón decía "Generando…". Los paneles
seguían activos: se podía reordenar, quitar documentos o cambiar las
observaciones, y lo que se veía dejaba de ser lo que se mandó. Si el pedido
pasaba los 120 s (`CASE_FILE_TIMEOUT_MS`), el aviso decía "Intentá de nuevo en
unos minutos", pero el backend lo guarda igual: reintentar dejaba otra
versión en la carpeta.

**Ahora:**

- **Mientras se genera**, los dos paneles quedan deshabilitados y atenuados:
  son un `fieldset disabled`, y el arrastre se apaga aparte
  (`CaseFileDocumentsPanel` con `disabled`). Bajo el botón, "Uniendo la
  carátula y 3 documentos. Puede tardar un par de minutos." y el tiempo que
  lleva (`generatingMessage`, `elapsedLabel`). El botón suma un aro que gira
  y debajo corre una barra que va y viene, la misma espera que la carpeta del
  detalle (quietos con movimiento reducido). Es una barra sin avance a
  propósito: el contrato no tiene cómo consultar en qué paso va el servidor,
  y por eso tampoco hay mensajes de etapa.
- ~~**Si se intenta salir mientras se genera**~~ **Reemplazado el
  16/11/2026** por las tareas en segundo plano (entrada de esa fecha): ya no
  se frena la salida. Lo que decía: **si se intenta salir mientras se genera**, un aviso: "El expediente se
  está generando", con "Quedarme" y "Salir igual". El servidor lo termina
  igual, pero quien sale no ve el resultado y al volver lo generaría de
  nuevo. Cubre el rail, las migas, la flecha y el atrás del navegador
  (`useBlocker`); recargar o cerrar la pestaña muestra el diálogo del
  navegador (`beforeunload`), cuyo texto no se elige. Si la generación
  termina con el aviso abierto, se cierra y se queda en la pantalla.
- **Si no llega la respuesta** (corte por tiempo o red caída), en lugar del
  aviso genérico queda uno fijo en "Resultado": el expediente puede haberse
  generado, y antes de volver a generarlo conviene mirar "Documentación"
  (`UNCONFIRMED_CASE_FILE_MESSAGE`). Se vuelve a leer la carpeta, así el
  nombre estimado sube de versión si ya quedó guardado. El aviso se va al
  generar de nuevo.
- Los errores con respuesta (400, 422, 502) siguen como antes.

Tests: `components/cases/GenerateCaseFilePage.test.tsx` ("mientras genera…",
"si no llega la respuesta…", "si se intenta salir…", "Salir igual…"),
`unit/cases/caseFile.test.ts` ("mientras se genera"). La animación, el
contador y el diálogo de `beforeunload` no se prueban en jsdom.

---

## 2026-11-03 — "Descargar" en la tarjeta "Documentación" (HU38)

**Pedido:** del equipo (Facundo Fiorani). Para bajar un escrito había que
abrirlo en Drive y descargarlo desde ahí.

**Antes (prototipo):** cada documento tenía sólo "Abrir", que lo abre en
Drive. La descarga por la API (`GET /cases/{caseId}/documents/{documentId}/file`,
V5 §3.12) la usaba únicamente "Generar expediente" (decisión del 28/10/2026 en
`TESTING.md` §11).

**Ahora:** cada fila suma "Descargar", al lado de "Abrir", que baja el archivo
por la API como adjunto. No cambia el contrato: el endpoint ya preveía la
descarga de cualquier documento de la carpeta (HU38).

- Quién descarga sigue la regla de la API (D-103): el Abogado y la Secretaría,
  todos los documentos (`cases.downloadDocument` en `ACTION_ACCESS`); el
  expediente, cualquiera. El Administrador sin otro rol no tiene la carpeta
  compartida en Drive (D-83): en los demás documentos ve "Descargar"
  deshabilitado, con el motivo en el `title`. Ese texto no sale del prototipo.
- Un documento de Google llega exportado a PDF (V5 `:7595`) y se guarda con
  ".pdf" (`documentDownloadName`), como el nombre que pone el servidor.
- Mientras baja, sólo el botón de esa fila queda deshabilitado. Si Drive no
  responde, un aviso con el mensaje del servidor; la lista queda.
- En el teléfono (720px) los botones bajan a su renglón, debajo del nombre:
  al lado, el nombre quedaba en un par de letras.
- `useDownloadCaseDocument` recibe el nombre del archivo (`fileName`) en vez
  de calcularlo: `api/` no depende de `utils/`.

El aspecto se pidió a Claude Design; si cambia, se ajusta la tarjeta. Tests:
`components/cases/CaseDetailPage.documents.test.tsx` ("descarga (CA-38.7)"),
`unit/app/actionAccess.test.ts`, `unit/cases/caseDocument.test.ts`.

---

## 2026-11-03 — Flecha de volver en las pantallas de causas

**Pedido:** del equipo (Facundo Fiorani). Para volver había que usar el botón
atrás del navegador o el rail, que deja en la entrada de la sección.

**Antes (prototipo):** sólo las migas, que llevan siempre a `/causas` aunque se
haya entrado a la causa desde Inicio.

**Ahora:** una flecha chica antes de las migas (`Breadcrumbs` con `onBack`) en
el detalle, Registrar causa, Registrar o Modificar acto (`proceedings/`) y
Generar expediente. Vuelve a la pantalla anterior de la aplicación
(`useGoBack`); si se entró por la URL, va a la pantalla de la que cuelga: el
listado desde el detalle y el alta, el detalle desde el acto y el expediente.

- Volver o guardar en el acto y "Volver a la causa" del expediente también
  vuelven atrás en lugar de sumar el detalle al historial: si no, la flecha
  del detalle llevaría de nuevo al formulario.
- Registrar una causa reemplaza el alta por el detalle en el historial, por lo
  mismo.
- La flecha del alta descarta el borrador, como la miga "Causas".

Los filtros del listado siguen sin conservarse al volver: viven en el estado de
la página, no en la URL. Quedó para más adelante.

---

## 2026-10-29 — Generar expediente (HU25) y vista previa de la carátula (HU24)

**Pedido:** decisiones de Luciano Cipolla al programar la pantalla, donde el
prototipo no alcanza o choca con el contrato.

**Antes (prototipo):** la pantalla "Generar expediente" ofrece todos los
documentos que no son expediente, ordena sólo arrastrando y dibuja la hoja de
carátula en HTML, sobre una imagen de la plantilla.

**Ahora** (`GenerateCaseFilePage` en `/causas/:caseId/expediente`):

- **Sin carpeta creada** la pantalla abre igual: la vista previa funciona
  (CA-24.9), la lista dice "La carpeta de la causa todavía no está creada en
  Drive." y "Generar PDF" queda deshabilitado, en lugar de esperar el `422
  CASE_FOLDER_NOT_AVAILABLE`.
- **Un documento que no se puede convertir** (`convertibleToPdf: false`) se
  muestra en "No incluidos" con "No se puede convertir a PDF" e "Incluir"
  deshabilitado. No se elige solo: daría `422 DOCUMENT_NOT_CONVERTIBLE`.
- **El nombre de "Resultado"** antes de generar se estima con la versión más
  alta de la carpeta + 1 (`caseFileNamePreview`). La versión la lleva el
  servidor: después de generar se muestra el nombre que devuelve.
- **Orden:** además del arrastre del prototipo (desde toda la tarjeta, con
  mouse o con el dedo), cada documento lleva "↑" y "↓". Sirven con el
  teclado, y son lo que prueba el orden: jsdom no calcula posiciones, así que
  el arrastre no tiene test.
- **Colores** de los recuadros "PDF" / "DOC": los tokens `danger` y `primary`
  en lugar de los hexadecimales del prototipo.
- **Vista previa de la carátula:** muestra el PDF de `GET /cases/{caseId}/cover`,
  no una hoja dibujada en el front. D-94 pide que lo que se ve sea lo que se
  imprime, y las partes de cada recuadro las decide el backend. Se presenta
  como el prototipo (la hoja sola sobre el fondo oscuro, sin la barra del
  visor de PDF en Chrome y Edge), en `CoverPreviewModal`. Con el mock la hoja
  es texto suelto (`pdf.ts`): la del estudio llega con el backend.
- **"Modificá los datos de la causa"** abre "Modificar causa" en la misma
  pantalla, como el prototipo. Para eso la orquestación del diálogo pasó de
  `CaseDetailPage` a `api/useCaseEdit.ts` (acordado con Facundo Fiorani), que
  usan las dos pantallas. El hook importa dos tipos de `components/`
  (`CaseEditFormProps`, `SelectedQualification`), la validación de
  `schemas/case.schema` y cuatro funciones de `utils/` (`buildCasePatch`,
  `caseForm`, `suggestedCaption`, `toFormErrors`): es el único archivo de
  `api/` que importa algo más que `types/`.

---

## 2026-10-28 — Línea de vida: "Modificar" no se ofrece en una causa prescripta

**Pedido:** decisión del equipo al planificar HU28 (Ezequiel Purro), donde el
prototipo no alcanza.

**Antes (prototipo):** cada acto procesal de la línea de vida lleva
"Modificar", en cualquier causa.

**Ahora:** en una causa marcada prescripta (`prescriptionDeclaration` distinto
de `null`) la línea de vida no dibuja "Modificar" (`canModifyActs` de
`CaseTimeline`, desde `CaseDetailPage`). Los actos de una causa "Prescripta"
no se modifican: el backend responde `422 CASE_IN_TERMINAL_STATE` (D-99,
CA-28.9), así que ofrecer el botón sólo llevaría a un error. Si alguien entra
a `/causas/:caseId/acto/:actId` escribiendo la URL, el `422` se muestra con su
mensaje al guardar. En las demás causas terminales el botón sigue, porque ahí
corregir el acto que la cerró es posible (CA-28.8).

---

## 2026-10-21 — Registrar causa: borrador y calificaciones dadas de baja

**Pedido:** que lo cargado en "Registrar causa" no se pierda al irse a otra
pantalla, sin perder la posibilidad de salir y volver con el formulario vacío.

**Antes:** el formulario vivía sólo en el estado de la página. Ir a otra
sección del rail lo desmontaba y al volver arrancaba vacío.

**Ahora:**

- Cada cambio se guarda como borrador en `sessionStorage`
  (`utils/caseDraft.ts`), con la clave `vz-draft:case:{id del usuario}`. Dura
  lo que la pestaña. El formulario sin tocar no se guarda.
- Al volver con un borrador, un modal pregunta "Tenés una causa sin terminar":
  **Recuperar** lo carga, **Empezar de nuevo** lo borra. No se cierra de
  ninguna otra forma: ni con Escape ni con un click en el fondo. Por eso usa
  `Modal` y no `FormModal`, que con esos dos gestos llama a `onCancel`.
- El borrador se borra al registrar la causa, con Cancelar o la miga "Causas",
  con "Empezar de nuevo" y al cerrar sesión a pedido del usuario
  (`clearDrafts()` de `shared/lib/drafts.ts`, desde `AuthProvider`). Si la
  sesión se cierra por un token vencido **se conserva**: quien vuelve a entrar
  lo recupera. Como la clave lleva el usuario, otro que entre en la misma
  pestaña no lo ve.
- Un borrador con otra forma que la del formulario actual —claves de más o de
  menos, o un valor de otro tipo— se descarta sin preguntar. Así, sumar o
  sacar un campo de `CaseFormValues` invalida solo los borradores viejos.
- Se guardan sólo los valores: ni los errores ni el modal de cliente o
  calificación que estuviera abierto.

**Calificaciones dadas de baja.** Una calificación elegida que ya no viene en
el listado —se dio de baja mientras se cargaba la causa, o venía en un
borrador— antes desaparecía de la pantalla pero seguía viajando en el `POST`,
y el `400` del backend no se podía corregir: la fila con "Quitar" no existía.
Ahora se dibuja como "Calificación dada de baja" con su botón "Quitar"
(`UnavailableQualification` en `LegalQualificationPicker`), no cuenta para la
prescripción del resumen, y "Registrar causa" no sale hasta que se quite. El
cliente y el abogado no cambian: el select queda sin elegir y el `400` del
backend marca el campo (CA-18.10).

**Límite conocido:** el listado de calificaciones se pide con `limit: 100`
(`OPTIONS_LIMIT` en `RegisterCasePage`). Con más de 100 vigentes, las que
quedan afuera se verían como dadas de baja.

## Operación de la causa y cliente fijo (08/11/2026)

Revisión de V5 del 08/11/2026 (D-110, D-111). Un abogado que no es el
responsable sólo consulta la causa y genera su expediente:

- **Deshabilitado, no escondido.** "Modificar causa", "Dar de baja",
  "Marcar prescripta" y "Crear carpeta"/"Reintentar" se ven deshabilitados,
  con un `title` que dice quién puede ("Solo el abogado responsable (…) …").
  "Marcar prescripta" sigue escondido para la Secretaría (CA-33.2).
- **"Modificá los datos de la causa"**, en "Generar expediente", no se le
  ofrece: es un atajo dentro de un texto, y un enlace deshabilitado en medio
  de una oración se lee como roto. La vista previa y el expediente siguen.
- **La regla** vive en `caseOperation` (`utils/responsibleLawyer.ts`): el
  responsable, o un rol de `ACTION_ACCESS` (`cases.operateAnyCase`,
  `cases.declarePrescriptionAnyCase`). La página resuelve los roles con
  `useCan` y se los pasa.
- **El cliente** se muestra bloqueado en "Modificar causa", como el fuero, y
  no viaja en el `PATCH` (`400` si viaja). Se borró `captionWithClient`, que
  sólo servía para proponer la carátula al cambiarlo (D-105).
