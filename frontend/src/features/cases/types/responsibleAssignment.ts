/**
 * "Asignar responsable" de una causa huérfana (D-143). Viaja como
 * `PATCH /cases/{caseId}` con sólo `responsibleLawyerId` (`UpdateCaseBody`).
 */

/** El único campo del diálogo: el id del abogado elegido, o `''` sin elegir. */
export type AssignResponsibleFormValues = { responsibleLawyerId: string }

export type AssignResponsibleFormErrors = Partial<Record<keyof AssignResponsibleFormValues, string>>
