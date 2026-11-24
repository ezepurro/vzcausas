import { useState } from 'react'
import { isApiError } from '@/shared/api/ApiError'
import { useToast } from '@/app/providers/ToastContext'
import { Button, Icon, PageHeader, LoadError } from '@/shared/components/ui'
import { JURISDICTION_LABELS, type Jurisdiction } from '@/features/legal-params'
import { useDocumentTemplates } from '@/features/documents/api/useDocumentTemplates'
import { useCreateDocumentTemplate } from '@/features/documents/api/useCreateDocumentTemplate'
import { useUpdateDocumentTemplate } from '@/features/documents/api/useUpdateDocumentTemplate'
import { useDeleteDocumentTemplate } from '@/features/documents/api/useDeleteDocumentTemplate'
import { useDownloadDocumentTemplate } from '@/features/documents/api/useDownloadDocumentTemplate'
import type { DocumentTemplate, DocumentTemplateFormValues } from '@/features/documents/types/documentTemplate'
import {
    isValid,
    validateDocumentTemplate,
    type DocumentTemplateErrors,
} from '@/features/documents/schemas/documentTemplate.schema'
import { toCreateDocumentTemplateBody } from '@/features/documents/utils/toCreateDocumentTemplateBody'
import { buildDocumentTemplatePatch, hasChanges } from '@/features/documents/utils/buildDocumentTemplatePatch'
import { toUpdateDocumentTemplateBody } from '@/features/documents/utils/toUpdateDocumentTemplateBody'
import { toFormErrors } from '@/features/documents/utils/toFormErrors'
import { changeTemplateFile } from '@/features/documents/utils/templateNameFromFile'
import { countLabel, jurisdictionsPhrase, summarizeByJurisdiction } from '@/features/documents/utils/templateFormat'
import { JurisdictionCard } from '@/features/documents/components/JurisdictionCard'
import { DocumentTemplateCard } from '@/features/documents/components/DocumentTemplateCard'
import { DocumentTemplatesSkeleton } from '@/features/documents/components/DocumentTemplatesSkeleton'
import { DocumentTemplateFormModal } from '@/features/documents/components/DocumentTemplateFormModal'
import { DeleteDocumentTemplateModal } from '@/features/documents/components/DeleteDocumentTemplateModal'
import { usePageTitle } from '@/shared/hooks/usePageTitle'

/**
 * El catálogo es chico: se trae entero, en la vista general y en la de cada
 * fuero (V4 §3.10, "Cómo lo usa el prototipo"; D-57).
 */
const LIMIT = 100

/** Qué diálogo está abierto y sobre qué modelo: un solo estado. */
type Modal =
    | { kind: 'create' }
    | { kind: 'edit'; template: DocumentTemplate }
    | { kind: 'delete'; template: DocumentTemplate }
    | null

/** El fuero que se está mirando, o Penal desde la vista general (prototipo). */
function emptyForm(jurisdiction: Jurisdiction | null): DocumentTemplateFormValues {
    return { name: '', jurisdictions: [jurisdiction ?? 'CRIMINAL'], copyToNewCases: true, file: null }
}

export function DocumentTemplatesPage() {
    usePageTitle('Modelos formales')
    const toast = useToast()

    // null = vista general (tarjetas por fuero); un fuero = sus modelos.
    const [jurisdiction, setJurisdiction] = useState<Jurisdiction | null>(null)
    const [modal, setModal] = useState<Modal>(null)
    const [values, setValues] = useState<DocumentTemplateFormValues>(() => emptyForm(null))
    const [errors, setErrors] = useState<DocumentTemplateErrors>({})
    /* En el alta, el nombre que propuso el sistema con el archivo elegido, o
       `null` si el nombre lo escribió la persona (`changeTemplateFile`). */
    const [autoName, setAutoName] = useState<string | null>(null)

    const query = useDocumentTemplates({ limit: LIMIT, jurisdiction: jurisdiction ?? undefined })
    const create = useCreateDocumentTemplate()
    const update = useUpdateDocumentTemplate()
    const remove = useDeleteDocumentTemplate()
    const download = useDownloadDocumentTemplate()

    /* Al cambiar de vista, `keepPreviousData` dejaría a la vista los modelos
       de la anterior (los de todos los fueros) mientras llegan los nuevos. */
    const loading = query.isPending || query.isPlaceholderData
    const templates = query.data?.data ?? []

    //MODALES
    function openCreate() {
        setValues(emptyForm(jurisdiction))
        setErrors({})
        setAutoName(null)
        setModal({ kind: 'create' })
    }
    /* Al elegir el archivo en el alta, el nombre del modelo se propone con el
       del archivo, salvo que la persona lo haya escrito (`documents/CAMBIOS.md`). */
    function changeCreateValue<K extends keyof DocumentTemplateFormValues>(key: K, value: DocumentTemplateFormValues[K]) {
        if (key !== 'file') {
            setValues((s) => ({ ...s, [key]: value }))
            return
        }
        const change = changeTemplateFile(values, value as File | null, autoName)
        setValues(change.values)
        setAutoName(change.autoName)
    }
    function openEdit(template: DocumentTemplate) {
        // El archivo empieza vacío: sin uno nuevo, el modelo conserva el suyo.
        setValues({
            name: template.name,
            jurisdictions: [...template.jurisdictions],
            copyToNewCases: template.copyToNewCases,
            file: null,
        })
        setErrors({})
        setModal({ kind: 'edit', template })
    }
    function openDelete(template: DocumentTemplate) {
        setModal({ kind: 'delete', template })
    }
    function closeModal() {
        setModal(null)
    }

    //ERRORES DEL SERVIDOR (alta y modificación)
    function handleFormError(error: unknown) {
        if (!isApiError(error)) throw error

        // CA-34.9 y CA-36.3: el nombre repetido se marca en su campo.
        if (error.is('DOCUMENT_TEMPLATE_ALREADY_EXISTS')) {
            setErrors({ name: error.message })
            return
        }
        // CA-34.10 y CA-36.5
        if (error.is('FILE_TOO_LARGE')) {
            setErrors({ file: error.message })
            return
        }
        if (error.isValidation) {
            const fieldErrors = toFormErrors(error.details)
            if (!isValid(fieldErrors)) {
                setErrors(fieldErrors)
                return
            }
            // Un 400 sin ningún campo que marcar no puede quedar mudo.
        }
        /* CA-36.10: lo dieron de baja con el diálogo abierto. No hay nada que
           corregir: se cierra y la lista se vuelve a pedir. */
        if (error.isNotFound) {
            toast('error', error.message)
            closeModal()
            void query.refetch()
            return
        }
        // CA-34.7 y CA-36.8: Drive no responde (502). El modal queda abierto para reintentar.
        toast('error', error.message)
    }

    //ALTA DEL MODELO
    function submitCreate() {
        const found = validateDocumentTemplate(values)
        setErrors(found)
        if (!isValid(found)) return
        create.mutate(toCreateDocumentTemplateBody(values), {
            onSuccess: (template) => {
                toast('success', `Modelo "${template.name}" registrado para ${jurisdictionsPhrase(template.jurisdictions)}.`)
                closeModal()
            },
            onError: handleFormError,
        })
    }

    //MODIFICACION DEL MODELO (HU36)
    function submitEdit() {
        if (modal?.kind !== 'edit') return
        const found = validateDocumentTemplate(values, 'edit')
        setErrors(found)
        if (!isValid(found)) return

        // Un PATCH vacío es un 400 (CA-36.1): sin cambios no se llama.
        const changes = buildDocumentTemplatePatch(modal.template, values)
        if (!hasChanges(changes)) {
            closeModal()
            return
        }
        update.mutate({ id: modal.template.id, body: toUpdateDocumentTemplateBody(changes) }, {
            onSuccess: () => {
                toast('success', 'Modelo actualizado. Las causas ya creadas conservan la copia anterior.')
                closeModal()
            },
            onError: handleFormError,
        })
    }

    //BAJA DEL MODELO (HU37)
    function confirmDelete() {
        if (modal?.kind !== 'delete') return

        remove.mutate(modal.template.id, {
            // `info` y no `success`: salió bien, pero no es un logro.
            onSuccess: () => toast('info', 'Modelo dado de baja.'),
            /* CA-37.7 (404) o un error del servidor: se avisa. La tarjeta
               vuelve, o desaparece si ya no existía (`useDeleteDocumentTemplate`). */
            onError: (error) => {
                if (!isApiError(error)) throw error
                toast('error', error.message)
            },
        })
        // Se cierra al confirmar: la tarjeta ya salió de la lista. No hay nada que mostrar si falla.
        closeModal()
    }

    //DESCARGA (CA-35.6)
    function downloadFile(template: DocumentTemplate) {
        download.mutate(template, {
            onError: (error) => {
                if (!isApiError(error)) throw error
                toast('error', error.message)
            },
        })
    }

    //ESTADOS DE LA CONSULTA
    function renderStatus() {
        if (loading) return <DocumentTemplatesSkeleton view={jurisdiction ? 'templates' : 'jurisdictions'} />
        return (
            <LoadError title="No se pudieron cargar los modelos" error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />
        )
    }

    //VISTA GENERAL: UNA TARJETA POR FUERO (CA-35.4, CA-35.11)
    function renderOverview() {
        if (loading || query.isError) return renderStatus()
        return (
            <div className="vz-card-grid">
                {summarizeByJurisdiction(templates).map((summary) => (
                    <JurisdictionCard
                        key={summary.jurisdiction}
                        summary={summary}
                        onOpen={() => setJurisdiction(summary.jurisdiction)}
                    />
                ))}
            </div>
        )
    }

    //VISTA DE UN FUERO (CA-35.2, CA-35.3, CA-35.5, CA-35.10)
    function renderJurisdiction(current: Jurisdiction) {
        return (
            <>
                <div className="vz-template-bar">
                    <Button variant="secondary" size="sm" icon={<Icon name="back" />} onClick={() => setJurisdiction(null)}>
                        Fueros
                    </Button>
                    <span className="vz-template-bar__sep" aria-hidden="true">/</span>
                    <h2 className="vz-template-bar__title">Fuero {JURISDICTION_LABELS[current]}</h2>
                    {!loading && query.data && (
                        <span className="vz-template-bar__count">
                            {countLabel(query.data.pagination.totalItems, 'modelo', 'modelos')}
                        </span>
                    )}
                </div>

                {loading || query.isError ? renderStatus() : templates.length === 0 ? (
                    <div className="vz-empty">
                        <div className="vz-empty__text">Todavía no hay modelos en este fuero.</div>
                    </div>
                ) : (
                    // El orden alfabético lo da el backend (CA-35.3): acá no se ordena.
                    <div className="vz-card-grid">
                        {templates.map((template) => (
                            <DocumentTemplateCard
                                key={template.id}
                                template={template}
                                downloading={download.isPending && download.variables?.id === template.id}
                                onDownload={() => downloadFile(template)}
                                onEdit={() => openEdit(template)}
                                onDelete={() => openDelete(template)}
                            />
                        ))}
                    </div>
                )}

                <p className="vz-template-foot">
                    Lo que se copia a la carpeta de una causa es el archivo tal como estaba ese día: cada causa
                    conserva la versión con la que se abrió.
                </p>
            </>
        )
    }

    //PANTALLA
    return (
        <>
            <PageHeader
                eyebrow="Trabajo diario"
                title="Modelos formales"
                sub="Los escritos tipo del estudio, por fuero. Los que estén marcados para copiar se suman a la carpeta en Drive de cada causa nueva."
                actions={
                    <Button icon={<Icon name="plus" />} size="md" onClick={openCreate}>
                        Registrar modelo
                    </Button>
                }
            />

            {jurisdiction === null ? renderOverview() : renderJurisdiction(jurisdiction)}

            {modal?.kind === 'create' && (
                <DocumentTemplateFormModal
                    values={values}
                    errors={errors}
                    saving={create.isPending}
                    onChange={changeCreateValue}
                    onConfirm={submitCreate}
                    onCancel={closeModal}
                />
            )}
            {modal?.kind === 'edit' && (
                <DocumentTemplateFormModal
                    mode="edit"
                    sub={modal.template.name}
                    currentFileName={modal.template.fileName}
                    values={values}
                    errors={errors}
                    saving={update.isPending}
                    onChange={(key, value) => setValues((s) => ({ ...s, [key]: value }))}
                    onConfirm={submitEdit}
                    onCancel={closeModal}
                />
            )}
            {modal?.kind === 'delete' && (
                <DeleteDocumentTemplateModal
                    templateName={modal.template.name}
                    saving={remove.isPending}
                    onConfirm={confirmDelete}
                    onCancel={closeModal}
                />
            )}
        </>
    )
}