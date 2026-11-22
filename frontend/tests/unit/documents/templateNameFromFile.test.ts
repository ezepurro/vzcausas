import { describe, expect, it } from 'vitest'
import { changeTemplateFile, templateNameFromFile } from '@/features/documents/utils/templateNameFromFile'
import type { DocumentTemplateFormValues } from '@/features/documents/types/documentTemplate'

/**
 * El nombre del modelo que se propone con el archivo, en "Registrar modelo"
 * (`documents/CAMBIOS.md`): se pisa si está vacío o si lo puso el sistema, y
 * se respeta si lo escribió la persona.
 */

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const file = (name: string) => new File(['contenido'], name, { type: DOCX })
const form = (name = ''): DocumentTemplateFormValues => ({
    name,
    jurisdictions: ['CRIMINAL'],
    copyToNewCases: true,
    file: null,
})

describe('templateNameFromFile', () => {
    it('saca la extensión .docx, sin importar mayúsculas', () => {
        expect(templateNameFromFile('Contestación de demanda.docx')).toBe('Contestación de demanda')
        expect(templateNameFromFile('PODER.DOCX')).toBe('PODER')
    })

    it('no toca guiones ni guiones bajos', () => {
        expect(templateNameFromFile('recurso-de_queja.docx')).toBe('recurso-de_queja')
    })

    it('recorta a 150 caracteres', () => {
        expect(templateNameFromFile(`${'a'.repeat(200)}.docx`)).toHaveLength(150)
    })
})

describe('changeTemplateFile', () => {
    it('con el nombre vacío, lo propone con el del archivo', () => {
        const change = changeTemplateFile(form(), file('Poder general.docx'), null)
        expect(change.values.name).toBe('Poder general')
        expect(change.values.file?.name).toBe('Poder general.docx')
        expect(change.autoName).toBe('Poder general')
    })

    it('si el nombre lo puso el sistema, lo cambia con el archivo nuevo', () => {
        const change = changeTemplateFile(form('Poder general'), file('Poder especial.docx'), 'Poder general')
        expect(change.values.name).toBe('Poder especial')
        expect(change.autoName).toBe('Poder especial')
    })

    it('si el nombre lo escribió la persona, lo respeta', () => {
        const change = changeTemplateFile(form('Mi modelo'), file('Poder general.docx'), null)
        expect(change.values.name).toBe('Mi modelo')
        expect(change.values.file?.name).toBe('Poder general.docx')
        expect(change.autoName).toBeNull()
    })

    it('si editó el nombre propuesto, deja de pisarlo', () => {
        const change = changeTemplateFile(form('Poder general amplio'), file('Otro.docx'), 'Poder general')
        expect(change.values.name).toBe('Poder general amplio')
        expect(change.autoName).toBeNull()
    })

    it('quitar el archivo no borra el nombre', () => {
        const change = changeTemplateFile({ ...form('Poder general'), file: file('Poder general.docx') }, null, 'Poder general')
        expect(change.values.file).toBeNull()
        expect(change.values.name).toBe('Poder general')
        expect(change.autoName).toBe('Poder general')
    })
})
