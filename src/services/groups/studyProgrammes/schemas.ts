import { ClassLevel } from '@/prisma-generated-pn-types'
import { z } from 'zod'

// A text field writes '' when it is empty, which means "not set".
const optionalStringFromForm = z.preprocess(
    value => (value === '' ? null : value),
    z.string().trim().nullable().optional()
)

export const studyProgrammeDataFieldSchemas = z.object({
    name: z.string().min(1).trim(),
    code: z.string().min(1).trim(),
    instituteCode: optionalStringFromForm,
    classLevel: z.nativeEnum(ClassLevel).nullable().optional(),
    yearsLength: z.number().int().nullable().optional(),
    partOfOmega: z.boolean().optional(),
    studyProgrammeIds: z.number().array(),
})

export const studyProgrammeParamsFieldSchemas = z.object({
    id: z.number(),
    userId: z.number(),
})
