/**
 * El nombre del modelo que se propone a partir del archivo, en "Registrar
 * modelo" (`documents/CAMBIOS.md`). No está en el prototipo.
 */

import { NAME_MAX } from '@/features/documents/schemas/documentTemplate.schema'
import type { DocumentTemplateFormValues } from '@/features/documents/types/documentTemplate'

/**
 * El nombre del archivo sin la extensión `.docx` (sin importar mayúsculas),
 * sin espacios en los bordes y cortado al tope del nombre del modelo.
 * "Contestación de demanda.docx" → "Contestación de demanda". No toca guiones
 * ni guiones bajos: no se adivina cómo quería llamarlo.
 */
export function templateNameFromFile(fileName: string): string {
    return fileName.replace(/\.docx$/i, '').trim().slice(0, NAME_MAX)
}

/** Lo que queda después de elegir un archivo: los valores y el nombre que puso el sistema. */
export interface TemplateFileChange {
    values: DocumentTemplateFormValues
    /** El nombre que propuso el sistema, o `null` si el nombre es de la persona. */
    autoName: string | null
}

/**
 * Guarda el archivo elegido y propone el nombre del modelo con el del
 * archivo, salvo que la persona lo haya escrito.
 *
 * El nombre se pisa si está vacío o si sigue siendo el que puso el sistema
 * con el archivo anterior (`autoName`): así, al cambiar de archivo, el nombre
 * cambia con él. Si la persona escribió algo distinto, se respeta. Quitar el
 * archivo no borra el nombre.
 */
export function changeTemplateFile(
    values: DocumentTemplateFormValues,
    file: File | null,
    autoName: string | null,
): TemplateFileChange {
    const nameIsAuto = values.name.trim() === '' || values.name === autoName
    if (file === null || !nameIsAuto) {
        return { values: { ...values, file }, autoName: nameIsAuto ? autoName : null }
    }
    const name = templateNameFromFile(file.name)
    return { values: { ...values, file, name }, autoName: name }
}
