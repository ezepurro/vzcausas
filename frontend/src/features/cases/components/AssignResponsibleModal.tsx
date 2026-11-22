import { FormModal, type FieldSpec } from '@/shared/components/forms'
import type {
    AssignResponsibleFormErrors,
    AssignResponsibleFormValues,
} from '@/features/cases/types/responsibleAssignment'
import type { LawyerOption } from '@/features/cases/utils/lawyerOptions'

export interface AssignResponsibleModalProps {
    /** Bajo el título: la carátula de la causa. */
    caption: string
    values: AssignResponsibleFormValues
    errors: AssignResponsibleFormErrors
    /** Los abogados vigentes (`buildLawyerOptions`). */
    lawyerOptions: LawyerOption[]
    /** No se pudo pedir la lista de abogados: se avisa en el campo. */
    lawyersFailed: boolean
    /** true mientras el `PATCH` está en vuelo: bloquea el confirmar. */
    saving: boolean
    onChange: (k: string, v: string | boolean) => void
    onConfirm: () => void
    onCancel: () => void
}

/**
 * "Asignar responsable" de una causa huérfana (D-143): sólo el select del
 * abogado, no todo "Modificar causa". Guarda con `PATCH /cases/{caseId}` y
 * sólo `responsibleLawyerId` (`cases/CAMBIOS.md`).
 *
 * Arranca sin abogado elegido, con "Seleccionar responsable…", como
 * "Modificar causa" en una huérfana: sin esa opción el navegador mostraría
 * elegido al primero.
 *
 * No valida ni guarda: recibe los errores ya calculados y avisa con
 * `onConfirm`.
 */
export function AssignResponsibleModal({
    caption, values, errors, lawyerOptions, lawyersFailed, saving, onChange, onConfirm, onCancel,
}: AssignResponsibleModalProps) {
    const fields: FieldSpec[] = [
        {
            k: 'responsibleLawyerId',
            label: 'Abogado responsable',
            type: 'select',
            required: true,
            options: values.responsibleLawyerId === ''
                ? [{ value: '', label: 'Seleccionar responsable…' }, ...lawyerOptions]
                : lawyerOptions,
            note: lawyersFailed ? 'No se pudo cargar la lista de abogados.' : undefined,
            error: errors.responsibleLawyerId,
        },
    ]

    return (
        <FormModal
            title="Asignar responsable"
            sub={caption}
            width="sm"
            fields={fields}
            values={values}
            onChange={onChange}
            okLabel="Asignar"
            okDisabled={saving}
            onConfirm={onConfirm}
            onCancel={onCancel}
        />
    )
}
