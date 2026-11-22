import { useId, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useCan } from '@/app/access/useCan'
import { useGoBack } from '@/app/router/useGoBack'
import { useCurrentUser } from '@/app/providers/AuthContext'
import { useToast } from '@/app/providers/ToastContext'
import { useBackgroundTasks } from '@/app/providers/BackgroundTasksContext'
import { useStillShowing } from '@/shared/hooks/useStillShowing'
import { isApiError } from '@/shared/api/ApiError'
import { Breadcrumbs, Button, Icon, LoadError, Panel, type BreadcrumbItem } from '@/shared/components/ui'
import { usePageTitle } from '@/shared/hooks/usePageTitle'
import { formatDate, formatInstantDate, todayIsoDate } from '@/shared/lib/dates'
import { useCase } from '@/features/cases/api/useCase'
import { casesListPath } from '@/features/cases/utils/casesListPath'
import { useCaseEdit } from '@/features/cases/api/useCaseEdit'
import { useCaseTimeline } from '@/features/cases/api/useCaseTimeline'
import { useCreateCaseFolder } from '@/features/cases/api/useCreateCaseFolder'
import { useDeclarePrescription } from '@/features/cases/api/useDeclarePrescription'
import { useDeclareQualificationPrescription } from '@/features/cases/api/useDeclareQualificationPrescription'
import { useRegisterInterruptiveAct } from '@/features/cases/api/useRegisterInterruptiveAct'
import { CaseEditForm } from '@/features/cases/components/CaseEditForm'
import { CaseHeader } from '@/features/cases/components/CaseHeader'
import { CaseFacts } from '@/features/cases/components/CaseFacts'
import { CaseFolderCard } from '@/features/cases/components/CaseFolderCard'
import { CaseDetailSkeleton } from '@/features/cases/components/CaseSkeletons'
import { CaseTimeline } from '@/features/cases/components/CaseTimeline'
import { ClientCard } from '@/features/cases/components/ClientCard'
import { InterruptiveActModal } from '@/features/cases/components/InterruptiveActModal'
import { CasePrescriptionBar } from '@/features/cases/components/CasePrescriptionBar'
import { CaseQualifications } from '@/features/cases/components/CaseQualifications'
import { PrescriptionDeclarationModal } from '@/features/cases/components/PrescriptionDeclarationModal'
import {
    validateInterruptiveAct,
    type InterruptiveActFormErrors,
} from '@/features/cases/schemas/interruptiveAct.schema'
import {
    validatePrescriptionDeclaration,
    type PrescriptionDeclarationFormErrors,
} from '@/features/cases/schemas/prescriptionDeclaration.schema'
import type { Case, CaseLegalQualification } from '@/features/cases/types/case'
import type { InterruptiveActFormValues } from '@/features/cases/types/interruptiveAct'
import type { PrescriptionDeclarationFormValues } from '@/features/cases/types/prescriptionDeclaration'
import type { ProceduralAct } from '@/features/cases/types/proceduralAct'
import { canActOnCase, caseActors, caseOperation, isOrphanCase } from '@/features/cases/utils/responsibleLawyer'
import { sacLabel } from '@/features/cases/utils/sac'
import { toCreateInterruptiveActBody } from '@/features/cases/utils/toCreateInterruptiveActBody'
import { toDeclarePrescriptionBody } from '@/features/cases/utils/toDeclarePrescriptionBody'
import { toInterruptiveActFormErrors } from '@/features/cases/utils/toInterruptiveActFormErrors'
import { toPrescriptionDeclarationFormErrors } from '@/features/cases/utils/toPrescriptionDeclarationFormErrors'
import { useDeleteCase } from '@/features/cases/api/useDeleteCase'
import { DeleteCaseModal } from '@/features/cases/components/DeleteCaseModal'
import { validateDeleteCase, type DeleteCaseFormErrors } from '@/features/cases/schemas/caseDeletion.schema'
import type { DeleteCaseFormValues } from '@/features/cases/types/caseDeletion'
import { toDeleteCaseBody } from '@/features/cases/utils/toDeleteCaseBody'
import { useCaseDocuments } from '@/features/cases/api/useCaseDocuments'
import { useDownloadCaseDocument } from '@/features/cases/api/useDownloadCaseDocument'
import { CaseDocumentsCard } from '@/features/cases/components/CaseDocumentsCard'
import type { CaseDocument } from '@/features/cases/types/caseDocument'
import { documentDownloadName } from '@/features/cases/utils/caseDocument'
import { refreshCaseAfterAct } from '@/features/cases/api/refreshCaseAfterAct'
import { useAnnulProceduralAct } from '@/features/cases/api/useAnnulProceduralAct'
import { AnnulProceduralActModal } from '@/features/cases/components/AnnulProceduralActModal'
import {
    validateAnnulProceduralAct,
    type AnnulProceduralActFormErrors,
} from '@/features/cases/schemas/proceduralActAnnulment.schema'
import type { AnnulProceduralActFormValues } from '@/features/cases/types/proceduralActAnnulment'
import { toAnnulProceduralActBody } from '@/features/cases/utils/toAnnulProceduralActBody'
import { useLawyers } from '@/features/lawyers'
import { useUpdateCase } from '@/features/cases/api/useUpdateCase'
import { AssignResponsibleModal } from '@/features/cases/components/AssignResponsibleModal'
import type {
    AssignResponsibleFormErrors,
    AssignResponsibleFormValues,
} from '@/features/cases/types/responsibleAssignment'
import { buildLawyerOptions } from '@/features/cases/utils/lawyerOptions'
/**
 * Detalle de causa (HU22), en `/causas/:caseId`.
 *
 * Muestra el encabezado con el estado actual y su vencimiento, la prescripción
 * que rige la causa, la línea de vida (HU27), la tarjeta del cliente y los
 * datos propios del fuero (V4 D-67). Lo ve cualquier perfil: todo el estudio
 * accede a todas las causas (RN11).
 *
 * "Modificar causa" (HU19), "Dar de baja" (HU21), "Marcar prescripta" (HU33)
 * y crear o reintentar la carpeta los opera el abogado responsable, el
 * Administrador o la Secretaría (esta última no marca prescripta): un abogado
 * que no es el responsable sólo consulta y genera el expediente (V5 §4,
 * "Operación de la causa", D-110). Dar de baja vuelve al listado: para el
 * cliente la causa deja de existir (D-97). La fila "Sobre la causa" lleva, en
 * todos los fueros, "Generar expediente" (HU25), y en las causas penales suma
 * "Registrar acto interruptivo" (HU31) y "Marcar prescripta" (HU33). El pago
 * de tasa, que el prototipo también pone ahí, es de otra historia y no se dibuja.
 *
 * Al costado, la carpeta de la causa en Drive (HU39), con la que se crea o se
 * reintenta si falta, y debajo sus documentos (HU38), que se leen de ella.
 */
export function CaseDetailPage() {
    const { caseId: param } = useParams()
    const caseId = Number(param)
    const navigate = useNavigate()
    const validId = Number.isInteger(caseId) && caseId > 0
    const query = useCase(caseId)
    /* La línea de vida sólo necesita el id: se pide acá, junto con la causa, y
       no recién cuando `CaseDetail` se monta con la causa ya llegada. Es la
       misma consulta que lee el panel (comparten la clave), así que no sale
       dos veces. Los documentos no se adelantan: dependen de que la carpeta
       esté creada, y eso lo dice la causa (CA-38.5). */
    useCaseTimeline(caseId)
    // Al listado o a Inicio, según de dónde se entró.
    /* La flecha, la miga y la vuelta tras la baja llevan al último listado,
       con sus filtros (`casesListPath`, cases/CAMBIOS.md). */
    const goBack = useGoBack(casesListPath())

    const c = query.data
    // La carátula: es como se reconoce una causa entre varias pestañas (H-20).
    usePageTitle(c?.caption)
    const crumbs: BreadcrumbItem[] = [
        { label: 'Causas', onClick: () => navigate(casesListPath()) },
        { label: c ? sacLabel(c.sacNumber) : '…' },
    ]

    let body: ReactNode
    if (!validId) {
        body = <Empty title="No se encontró la causa" text="La dirección no corresponde a ninguna causa." />
    } else if (query.isPending) {
        body = <CaseDetailSkeleton />
    } else if (query.isError) {
        body = (
            <Panel>
                <LoadError title="No se pudo cargar la causa" error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />
            </Panel>
        )
    } else {
        body = <CaseDetail case={query.data} />
    }

    return (
        <>
            <Breadcrumbs items={crumbs} onBack={goBack} />
            {body}
        </>
    )
}

/** El aviso de "Dar de baja", del prototipo. */
const CASE_DELETED = 'Causa dada de baja. Se conserva el historial completo.'
/**
 * El aviso de "Anular acto procesal" (HU29). No es el del prototipo ("Queda
 * asentado en el ciclo de vida"): por D-124 el acto deja de mostrarse
 * (`cases/CAMBIOS.md`).
 */
const ACT_ANNULLED = 'Acto anulado. El estado de la causa se recalculó.'
/** El aviso de "Asignar responsable" (D-143), con el cierre del de "Modificar causa". */
const RESPONSIBLE_ASSIGNED = 'Responsable asignado. El cambio queda asentado con usuario y fecha.'
/**
 * Qué modal está abierto, con sus valores y sus errores. "Modificar causa"
 * lleva su propio estado, en `useCaseEdit`, porque también lo abre "Generar
 * expediente".
 */
type ModalState =
    | { kind: 'interruptive'; values: InterruptiveActFormValues; errors: InterruptiveActFormErrors }
    | { kind: 'prescription'; values: PrescriptionDeclarationFormValues; errors: PrescriptionDeclarationFormErrors }
    /** D-113: declarar prescripta una calificación. */
    | {
          kind: 'qualificationPrescription'
          qualification: CaseLegalQualification
          values: PrescriptionDeclarationFormValues
          errors: PrescriptionDeclarationFormErrors
      }
    | { kind: 'delete'; values: DeleteCaseFormValues; errors: DeleteCaseFormErrors }
    /** HU29: anular un acto procesal de la línea de vida. */
    | { kind: 'annulAct'; act: ProceduralAct; values: AnnulProceduralActFormValues; errors: AnnulProceduralActFormErrors }
    /** D-143: asignarle abogado a una causa huérfana, sin el resto de "Modificar causa". */
    | { kind: 'assignResponsible'; values: AssignResponsibleFormValues; errors: AssignResponsibleFormErrors }
    | null

/** La pantalla con la causa ya cargada. */
function CaseDetail({ case: c }: { case: Case }) {
    const navigate = useNavigate()
    const toast = useToast()
    const { lawyer } = useCurrentUser()
    const showPrescription = useCan('cases.declarePrescription')
    const operateAnyCase = useCan('cases.operateAnyCase')
    const declarePrescriptionAnyCase = useCan('cases.declarePrescriptionAnyCase')
    const actOnOrphanCase = useCan('cases.actOnOrphanCase')
    const timeline = useCaseTimeline(c.id)
    /* Los documentos se leen de la carpeta: sin ella creada no hay pedido (CA-38.5). */
    const folderCreated = c.folder?.status === 'CREATED'
    const documents = useCaseDocuments(c.id, folderCreated)
    const canDownloadDocuments = useCan('cases.downloadDocument')
    const downloadDocument = useDownloadCaseDocument(c.id)
    const registerInterruptive = useRegisterInterruptiveAct(c.id)
    const declarePrescription = useDeclarePrescription(c.id)
    const declareQualificationPrescription = useDeclareQualificationPrescription(c.id)
    const createFolder = useCreateCaseFolder(c.id)
    const tasks = useBackgroundTasks()
    const isHere = useStillShowing(c.id)
    const edit = useCaseEdit(c)
    const deleteCase = useDeleteCase(c.id)
    const annulAct = useAnnulProceduralAct(c.id)
    const updateCase = useUpdateCase(c.id)
    /* Los abogados de "Asignar responsable": la misma consulta que ya pide
       `useCaseEdit` (misma clave), así que no sale dos veces. */
    const lawyersQuery = useLawyers({ page: 1, limit: 100 })
    const queryClient = useQueryClient()
    const [modal, setModal] = useState<ModalState>(null)

    /* Sólo el abogado responsable registra los actos de esta causa, procesales
       e interruptivos (D-30, D-50), o el Administrador si es huérfana (D-143).
       Depende de la causa: lo resuelve `canActOnCase`. */
    const canAct = canActOnCase(c, lawyer?.id ?? null, actOnOrphanCase)
    const orphan = isOrphanCase(c)
    /* Modificar, dar de baja, la carpeta y "Marcar prescripta" (D-110): el
       responsable, o un rol que opera cualquier causa. */
    const { canOperate, canDeclarePrescription } = caseOperation(c, lawyer?.id ?? null, {
        operate: operateAnyCase,
        declarePrescription: declarePrescriptionAnyCase,
    })
    /**
     * "Crear carpeta" / "Reintentar" (HU39) como tarea en segundo plano
     * (`api/caseTasks.ts`): la persona puede irse y una tarjeta le avisa cómo
     * terminó, aun después de un F5. Si sigue en esta causa cuando termina, el
     * resultado ya lo muestra "Carpeta en Drive" y la tarjeta se saca, salvo
     * que Drive todavía no haya contestado (`CREATING`) o que no haya llegado
     * respuesta: ahí la tarjeta sigue preguntando.
     */
    function requestFolder() {
        const caseId = c.id
        const work = createFolder.mutateAsync()
        const taskId = tasks.start({ kind: 'cases.folder', subject: c.caption, params: { caseId }, work })
        work.then(
            (folder) => {
                if (isHere(caseId) && folder.status !== 'CREATING') tasks.dismiss(taskId)
            },
            (error: unknown) => {
                if (isHere(caseId) && !(isApiError(error) && error.isNetworkError)) tasks.dismiss(taskId)
            },
        )
    }

    /* Quién puede lo que el usuario no puede. En una huérfana no hay abogado
       que nombrar: los actos son del Administrador (D-143). */
    const actors = caseActors(c)
    const notResponsibleNote = `${actors.operate} modifica o da de baja la causa.`
    /* Las notas visibles que explican los botones deshabilitados (H-53): el
       `title` no se ve en el teléfono ni se alcanza con el teclado. Va una
       por zona, pegada a sus botones, y dice sólo lo que está bloqueado ahí
       (tanda 18 de `docs/auditoria-front`): quien opera cualquier causa
       (Administrador, Secretaría) igual no registra sus actos. */
    /* La del encabezado: "Registrar acto procesal", "Modificar causa", "Dar de
       baja" y, en la línea de vida, "Registrar el primer acto". */
    const headNoteId = useId()
    const headNote = canAct
        ? null
        : canOperate
            ? `${actors.acts} registra actos.`
            : actors.actsAndOperateNote
    /* La de la fila "Sobre la causa": "Registrar acto interruptivo", "Marcar
       toda la causa prescripta" y "Marcar prescripta" de cada calificación. */
    const caseActionsNoteId = useId()
    const caseActionsNote = canAct
        ? null
        : showPrescription && !canDeclarePrescription
            ? `${actors.acts} registra actos interruptivos y marca prescripta la causa o sus calificaciones.`
            : `${actors.acts} registra actos interruptivos.`
    const goRegisterAct = () => navigate(`/causas/${c.id}/acto`)

    /* Los actos de una causa prescripta no se modifican ni se anulan (D-99,
       D-124): ahí la línea de vida no ofrece "Modificar" ni "Anular" (ver
       cases/CAMBIOS.md). */
    const canModifyActs = c.prescriptionDeclaration === null

    /* Sólo el responsable modifica y anula los actos (D-30): para los demás,
       "Modificar" y "Anular" van deshabilitados con esta nota, como "Registrar
       acto procesal". Antes estaba habilitado y avisaba al tocarlo (tanda 15
       de `docs/auditoria-front`). */
    const modifyBlockedNote = canAct
        ? null
        : `${actors.acts} modifica y anula los actos procesales.`

    function modifyAct(act: ProceduralAct) {
        if (!canAct) return
        navigate(`/causas/${c.id}/acto/${act.id}`)
    }

    /* HU29: "Anular" abre el diálogo ahí mismo, sin salir del detalle. */
    function openAnnulAct(act: ProceduralAct) {
        if (!canAct) return
        setModal({ kind: 'annulAct', act, values: { reason: '' }, errors: {} })
    }

    /* D-143: "Asignar responsable" abre sólo el select del abogado. */
    function openAssignResponsible() {
        if (!canOperate) return
        setModal({ kind: 'assignResponsible', values: { responsibleLawyerId: '' }, errors: {} })
    }

    /**
     * Le asigna abogado a la causa huérfana con `PATCH /cases/{caseId}` y sólo
     * `responsibleLawyerId` (D-143: `null` no se admite, hay que elegir uno).
     * `useUpdateCase` reemplaza el detalle: el aviso de causa sin responsable
     * deja de mostrarse y el encabezado nombra al abogado. Un 400 del campo se marca
     * en él; el resto va al aviso con el mensaje del servidor.
     */
    function submitAssignResponsible(values: AssignResponsibleFormValues) {
        const errors: AssignResponsibleFormErrors = values.responsibleLawyerId
            ? {}
            : { responsibleLawyerId: 'Elegí el abogado responsable.' }
        setModal({ kind: 'assignResponsible', values, errors })
        if (Object.keys(errors).length > 0) return
        updateCase.mutate(
            { responsibleLawyerId: Number(values.responsibleLawyerId) },
            {
                onSuccess: () => {
                    toast('success', RESPONSIBLE_ASSIGNED)
                    setModal(null)
                },
                onError: (error) => {
                    if (!isApiError(error)) throw error
                    const fieldError = error.isValidation ? error.details?.responsibleLawyerId : undefined
                    if (fieldError) {
                        setModal((m) => (m?.kind === 'assignResponsible'
                            ? { ...m, errors: { responsibleLawyerId: fieldError } }
                            : m))
                        return
                    }
                    toast('error', error.message)
                },
            },
        )
    }

    /* Actos interruptivos y prescripción sólo existen en el penal (D-50, D-52).
       Una causa ya prescripta está cerrada: no se ofrece ninguno de los dos. */
    const showCaseActions = c.jurisdiction === 'CRIMINAL' && c.prescriptionDeclaration === null

    function openInterruptive() {
        /* Deshabilitado para quien no es el responsable (D-30), como "Registrar
           acto procesal". Antes avisaba al tocarlo, como el prototipo (tanda 15). */
        if (!canAct) return
        setModal({ kind: 'interruptive', values: { name: '', actDate: todayIsoDate(), notes: '' }, errors: {} })
    }

    /* "Descargar" de la tarjeta "Documentación" (CA-38.7): se guarda con el
       nombre que pone el servidor (un documento de Google, como PDF). Si Drive
       no responde, el aviso trae el mensaje del servidor y la lista queda. */
    function downloadCaseDocument(doc: CaseDocument) {
        downloadDocument.mutate(
            { document: doc, disposition: 'attachment', fileName: documentDownloadName(doc) },
            {
                onError: (error) => {
                    if (!isApiError(error)) throw error
                    toast('error', error.message)
                },
            },
        )
    }

    function openPrescription() {
        setModal({
            kind: 'prescription',
            values: { prescriptionDate: todayIsoDate(), resolution: '', grounds: '' },
            errors: {},
        })
    }

    /** D-113: "Marcar prescripta" de una calificación de la lista del encabezado. */
    function openQualificationPrescription(qualification: CaseLegalQualification) {
        setModal({
            kind: 'qualificationPrescription',
            qualification,
            values: { prescriptionDate: todayIsoDate(), resolution: '', grounds: '' },
            errors: {},
        })
    }

        function openDelete() {
        setModal({ kind: 'delete', values: { reason: '' }, errors: {} })
    }
    function changeValue(k: string, v: string | boolean) {
        setModal((m) => (m === null ? m : ({ ...m, values: { ...m.values, [k]: v } } as ModalState)))
    }

    /* ---------------- errores del servidor ---------------- */

    /* Un 400 con detalle se marca en sus campos; el resto (los 422 de estado
       terminal o de prescripción que no aplica) va al aviso, con el mensaje
       del servidor. Los errores de "Modificar causa" los maneja `useCaseEdit`. */
    function handleApiError(error: unknown) {
        if (!isApiError(error)) throw error
        if (error.isValidation && modal !== null) {
            // Sólo los campos que el modal abierto muestra.
            const fieldErrors = modal.kind === 'interruptive'
                ? toInterruptiveActFormErrors(error.details)
                : modal.kind === 'prescription' || modal.kind === 'qualificationPrescription'
                    ? toPrescriptionDeclarationFormErrors(error.details)
                    : (error.details?.reason ? { reason: error.details.reason } : {})
            if (Object.keys(fieldErrors).length > 0) {
                setModal((m) => (m === null ? m : ({ ...m, errors: fieldErrors } as ModalState)))
                return
            }
            // Un 400 sin ningún campo que marcar no puede quedar mudo.
        }
        toast('error', error.message)
    }

    function submitInterruptive(values: InterruptiveActFormValues) {
        const errors = validateInterruptiveAct(values)
        setModal({ kind: 'interruptive', values, errors })
        if (Object.keys(errors).length > 0) return
        registerInterruptive.mutate(toCreateInterruptiveActBody(values), {
            onSuccess: (act) => {
                toast(
                    'success',
                    `Acto interruptivo registrado. La prescripción se reinició desde el ${formatDate(act.actDate)}.`,
                )
                setModal(null)
            },
            onError: handleApiError,
        })
    }

    function submitPrescription(values: PrescriptionDeclarationFormValues) {
        const errors = validatePrescriptionDeclaration(values)
        setModal({ kind: 'prescription', values, errors })
        if (Object.keys(errors).length > 0) return
        declarePrescription.mutate(toDeclarePrescriptionBody(values), {
            onSuccess: () => {
                toast('success', 'Causa marcada como prescripta. Se cerraron los plazos abiertos.')
                setModal(null)
            },
            onError: handleApiError,
        })
    }

    /**
     * D-113: declara prescripta una calificación. Si era la última sin
     * declarar, la causa pasa a "Prescripta" y el aviso es el de la causa.
     */
    function submitQualificationPrescription(qualification: CaseLegalQualification, values: PrescriptionDeclarationFormValues) {
        const errors = validatePrescriptionDeclaration(values)
        setModal({ kind: 'qualificationPrescription', qualification, values, errors })
        if (Object.keys(errors).length > 0) return
        declareQualificationPrescription.mutate(
            { legalQualificationId: qualification.id, body: toDeclarePrescriptionBody(values) },
            {
                onSuccess: (updated) => {
                    toast(
                        'success',
                        updated.prescriptionDeclaration
                            ? 'Causa marcada como prescripta. Se cerraron los plazos abiertos.'
                            : 'Calificación declarada prescripta.',
                    )
                    setModal(null)
                },
                onError: handleApiError,
            },
        )
    }

        /**
     * Da de baja la causa y vuelve al listado (CA-21.1). El motivo es opcional
     * (CA-21.2). El aviso es `info`: salió bien, pero no es un logro. Si falla,
     * el diálogo queda abierto con el mensaje del servidor y la causa sigue.
     */
    function submitDelete(values: DeleteCaseFormValues) {
        const errors = validateDeleteCase(values)
        setModal({ kind: 'delete', values, errors })
        if (Object.keys(errors).length > 0) return
        deleteCase.mutate(toDeleteCaseBody(values), {
            onSuccess: () => {
                toast('info', CASE_DELETED)
                navigate(casesListPath())
            },
            onError: handleApiError,
        })
    }

    /**
     * Anula el acto (HU29) y se queda en el detalle, que ya muestra la causa
     * recalculada: la mutación termina cuando llegaron la causa y la línea de
     * vida nuevas (CA-29.1). El motivo es opcional. El aviso es `info`, como
     * el de una baja.
     *
     * Un 400 del motivo se marca en el campo. Los demás rechazos (403 si
     * cambió el responsable, 422 si la marcaron prescripta, 404 si otro ya lo
     * anuló) se avisan con el texto del backend y cierran el diálogo: no hay
     * nada que corregir ahí. Con el 404 se vuelve a pedir la causa, que ya no
     * tiene ese acto.
     */
    function submitAnnulAct(act: ProceduralAct, values: AnnulProceduralActFormValues) {
        const errors = validateAnnulProceduralAct(values)
        setModal({ kind: 'annulAct', act, values, errors })
        if (Object.keys(errors).length > 0) return
        annulAct.mutate(
            { actId: act.id, body: toAnnulProceduralActBody(values) },
            {
                onSuccess: () => {
                    toast('info', ACT_ANNULLED)
                    setModal(null)
                },
                onError: (error) => {
                    if (!isApiError(error)) throw error
                    if (error.isValidation && error.details?.reason) {
                        setModal((m) => (m?.kind === 'annulAct' ? { ...m, errors: { reason: error.details?.reason } } : m))
                        return
                    }
                    toast('error', error.message)
                    setModal(null)
                    if (error.isNotFound) void refreshCaseAfterAct(queryClient, c.id)
                },
            },
        )
    }

    return (
        <>
            <CaseHeader
                case={c}
                showInstructor
                details={
                    <CaseQualifications
                        case={c}
                        declare={showCaseActions && showPrescription
                            ? {
                                  enabled: canDeclarePrescription,
                                  disabledTitle: `${actors.prescription} declara la prescripción de sus calificaciones.`,
                                  disabledNoteId: caseActionsNoteId,
                                  onDeclare: openQualificationPrescription,
                              }
                            : undefined}
                    />
                }
                actions={
                    <>
                        <Button
                            icon={<Icon name="plus" />}
                            disabled={!canAct}
                            aria-describedby={headNote ? headNoteId : undefined}
                            onClick={goRegisterAct}
                        >
                            Registrar acto procesal
                        </Button>
                        {/* Si sólo los actos están bloqueados, la nota va junto a
                            su botón; si además lo están los de abajo, después de ellos. */}
                        {headNote && canOperate && (
                            <p className="vz-case-head__note" id={headNoteId}>{headNote}</p>
                        )}
                        {/* El responsable, el Administrador o la Secretaría (D-110). */}
                        <div className="vz-case-head__buttons">
                            <Button
                                variant="secondary"
                                size="sm"
                                disabled={!canOperate}
                                title={canOperate ? undefined : notResponsibleNote}
                                aria-describedby={canOperate ? undefined : headNoteId}
                                onClick={edit.open}
                            >
                                Modificar causa
                            </Button>
                            <Button
                                variant="danger"
                                size="sm"
                                disabled={!canOperate}
                                title={canOperate ? undefined : notResponsibleNote}
                                aria-describedby={canOperate ? undefined : headNoteId}
                                onClick={openDelete}
                            >
                                Dar de baja
                            </Button>
                        </div>
                        {headNote && !canOperate && (
                            <p className="vz-case-head__note" id={headNoteId}>{headNote}</p>
                        )}
                    </>
                }
            >
                {/* Una causa huérfana (D-143): sigue vigente y sus plazos corren.
                    Quien la opera le asigna abogado con "Asignar responsable",
                    un diálogo con sólo ese campo (también puede desde
                    "Modificar causa"). */}
                {orphan && (
                    <div className="vz-case-orphan" role="note">
                        <p>
                            <b>Esta causa no tiene abogado responsable</b>
                            {c.orphanedAt && <> desde el {formatInstantDate(c.orphanedAt)}</>}. Sus plazos y su prescripción siguen corriendo.
                        </p>
                        {canOperate && (
                            <Button variant="secondary" size="sm" onClick={openAssignResponsible}>
                                Asignar responsable
                            </Button>
                        )}
                    </div>
                )}
                <CasePrescriptionBar case={c} />
                <div className="vz-case-actions">
                    <span className="vz-case-actions__label">Sobre la causa</span>
                    {showCaseActions && (
                        <Button
                            variant="secondary"
                            size="sm"
                            disabled={!canAct}
                            aria-describedby={caseActionsNote ? caseActionsNoteId : undefined}
                            onClick={openInterruptive}
                        >
                            Registrar acto interruptivo
                        </Button>
                    )}
                    {/* Lo genera cualquier perfil, en cualquier fuero (HU25): no va en ACTION_ACCESS. */}
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/causas/${c.id}/expediente`)}>
                        Generar expediente
                    </Button>
                    {/* La Secretaría no lo ve: no es suyo (CA-33.2). Un abogado que no es
                        el responsable lo ve deshabilitado (D-110, CA-33.16). */}
                    {showCaseActions && showPrescription && (
                        <Button
                            variant="danger"
                            size="sm"
                            disabled={!canDeclarePrescription}
                            title={canDeclarePrescription
                                ? undefined
                                : `${actors.prescription} marca prescripta la causa.`}
                            aria-describedby={canDeclarePrescription ? undefined : caseActionsNoteId}
                            onClick={openPrescription}
                        >
                            Marcar toda la causa prescripta
                        </Button>
                    )}
                    {showCaseActions && caseActionsNote && (
                        <p className="vz-case-actions__note" id={caseActionsNoteId}>{caseActionsNote}</p>
                    )}
                </div>

            </CaseHeader>

            <div className="vz-case-detail">
                <CaseTimeline
                    entries={timeline.data}
                    loading={timeline.isPending}
                    error={timeline.isError ? timeline.error : null}
                    onRetry={() => void timeline.refetch()}
                    retrying={timeline.isFetching}
                    canRegisterAct={canAct}
                    onRegisterAct={goRegisterAct}
                    registerNoteId={headNoteId}
                    canModifyActs={canModifyActs}
                    onModifyAct={modifyAct}
                    onAnnulAct={openAnnulAct}
                    modifyBlockedNote={modifyBlockedNote}
                />
                <div className="vz-case-detail__aside">
                    <ClientCard client={c.client} />
                    <CaseFacts case={c} />
                    <CaseFolderCard
                        case={c}
                        canCreate={canOperate}
                        creating={createFolder.isPending}
                        error={
                            createFolder.isError
                                ? isApiError(createFolder.error) ? createFolder.error.message : 'Ocurrió un error inesperado.'
                                : null
                        }
                        onCreate={requestFolder}
                    />
                    <CaseDocumentsCard
                        folderCreated={folderCreated}
                        documents={documents.data?.documents}
                        readAt={documents.data?.readAt}
                        loading={documents.isPending}
                        error={
                            documents.isError
                                ? isApiError(documents.error) ? documents.error.message : 'Ocurrió un error inesperado.'
                                : null
                        }
                        canDownloadDocuments={canDownloadDocuments}
                        downloadingId={downloadDocument.isPending ? downloadDocument.variables.document.id : null}
                        onDownload={downloadCaseDocument}
                    />
                </div>
            </div>

            {modal?.kind === 'interruptive' && (
                <InterruptiveActModal
                    caption={c.caption}
                    values={modal.values}
                    errors={modal.errors}
                    saving={registerInterruptive.isPending}
                    onChange={changeValue}
                    onConfirm={() => submitInterruptive(modal.values)}
                    onCancel={() => setModal(null)}
                />
            )}
            {modal?.kind === 'prescription' && (
                <PrescriptionDeclarationModal
                    caption={c.caption}
                    values={modal.values}
                    errors={modal.errors}
                    saving={declarePrescription.isPending}
                    onChange={changeValue}
                    onConfirm={() => submitPrescription(modal.values)}
                    onCancel={() => setModal(null)}
                />
            )}
            {modal?.kind === 'qualificationPrescription' && (
                <PrescriptionDeclarationModal
                    caption={c.caption}
                    qualificationName={modal.qualification.name}
                    values={modal.values}
                    errors={modal.errors}
                    saving={declareQualificationPrescription.isPending}
                    onChange={changeValue}
                    onConfirm={() => submitQualificationPrescription(modal.qualification, modal.values)}
                    onCancel={() => setModal(null)}
                />
            )}
            {edit.form && <CaseEditForm {...edit.form} />}
            {modal?.kind === 'delete' && (
                <DeleteCaseModal
                    caption={c.caption}
                    values={modal.values}
                    errors={modal.errors}
                    saving={deleteCase.isPending}
                    onChange={changeValue}
                    onConfirm={() => submitDelete(modal.values)}
                    onCancel={() => setModal(null)}
                />
            )}
            {modal?.kind === 'annulAct' && (
                <AnnulProceduralActModal
                    actLabel={`${modal.act.resultingState.name} · ${formatDate(modal.act.actDate)}`}
                    values={modal.values}
                    errors={modal.errors}
                    saving={annulAct.isPending}
                    onChange={changeValue}
                    onConfirm={() => submitAnnulAct(modal.act, modal.values)}
                    onCancel={() => setModal(null)}
                />
            )}
            {modal?.kind === 'assignResponsible' && (
                <AssignResponsibleModal
                    caption={c.caption}
                    values={modal.values}
                    errors={modal.errors}
                    lawyerOptions={buildLawyerOptions(lawyersQuery.data?.data ?? [], lawyer?.id ?? null)}
                    lawyersFailed={lawyersQuery.isError}
                    saving={updateCase.isPending}
                    onChange={changeValue}
                    onConfirm={() => submitAssignResponsible(modal.values)}
                    onCancel={() => setModal(null)}
                />
            )}
        </>
    )
}

/** Error o causa inexistente, dentro de un panel. */
function Empty({ title, text }: { title: string; text?: string }) {
    return (
        <Panel>
            <div className="vz-empty">
                <div className="vz-empty__title">{title}</div>
                {text && <div className="vz-empty__text">{text}</div>}
            </div>
        </Panel>
    )
}