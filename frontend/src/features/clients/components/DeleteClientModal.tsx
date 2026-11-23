import type { ReactNode } from 'react'
import { FormModal, type FieldSpec } from '@/shared/components/forms'
import { Button, Modal } from '@/shared/components/ui'
import { CLIENT_DELETION_MAX_LENGTH, type DeleteClientFormErrors } from '@/features/clients/schemas/clientDeletion.schema'
import type { DeleteClientFormValues } from '@/features/clients/types/clientDeletion'

/** Lo que muestra el diálogo cuando el cliente no se puede dar de baja. */
export interface DeleteClientBlocked {
    /**
     * Por qué: el aviso previo (`activeCases > 0`) o el mensaje del
     * `409 CLIENT_HAS_ACTIVE_CASES`, tal como lo manda el backend.
     */
    message: string
    /** La lista de sus causas activas: la arma `cases` (`ClientActiveCases`). */
    activeCases: ReactNode
}

export interface DeleteClientModalProps {
    /** El nombre del cliente, bajo el título: "JUÁREZ, Mónica E.". */
    clientName: string
    values: DeleteClientFormValues
    errors: DeleteClientFormErrors
    /**
     * Con valor, el cliente no se puede dar de baja: el diálogo dice por qué,
     * lista sus causas activas y sólo ofrece "Cerrar". `null`, la baja normal.
     */
    blocked: DeleteClientBlocked | null
    /** true mientras la baja está en vuelo: bloquea el confirmar. */
    saving: boolean
    onChange: (k: string, v: string | boolean) => void
    onConfirm: () => void
    onCancel: () => void
}

/**
 * El diálogo "Eliminar cliente" (HU11), con los textos del prototipo.
 *
 * La baja es lógica (RN12) y la puede cualquier perfil. El motivo es opcional
 * (CA-11.7) y queda en la auditoría.
 *
 * Con causas activas no procede (D-122): el prototipo deja eliminar y sólo
 * avisa cuántas tiene, pero manda el contrato. Con `blocked`, el diálogo no
 * es un formulario: dice por qué, lista las causas activas (CA-11.2) y sólo
 * ofrece "Cerrar", sin motivo ni "Eliminar" (`clients/CAMBIOS.md`).
 *
 * No valida ni da de baja: recibe los errores ya calculados y avisa con
 * `onConfirm`.
 */
export function DeleteClientModal({
    clientName, values, errors, blocked, saving, onChange, onConfirm, onCancel,
}: DeleteClientModalProps) {
    if (blocked) {
        return (
            <Modal
                title="Eliminar cliente"
                sub={clientName}
                width="sm"
                onClose={onCancel}
                footer={<Button variant="secondary" onClick={onCancel}>Cerrar</Button>}
            >
                {/* `alert`: si llega por el 409, aparece después de confirmar, y
                    un lector de pantalla lo tiene que leer sin ir a buscarlo. */}
                <p className="vz-modal__note vz-modal__note--danger">
                    <span role="alert">{blocked.message}</span>
                </p>
                <p className="vz-client-delete__label">Sus causas activas</p>
                {blocked.activeCases}
            </Modal>
        )
    }

    const fields: FieldSpec[] = [
        {
            k: 'reason',
            label: 'Motivo (opcional)',
            type: 'area',
            placeholder: 'Queda asentado en el historial.',
            maxLength: CLIENT_DELETION_MAX_LENGTH.reason,
            error: errors.reason,
        },
    ]

    return (
        <FormModal
            title="Eliminar cliente"
            sub={clientName}
            tone="danger"
            width="sm"
            fields={fields}
            values={values}
            onChange={onChange}
            okLabel="Eliminar"
            okDisabled={saving}
            onConfirm={onConfirm}
            onCancel={onCancel}
        />
    )
}