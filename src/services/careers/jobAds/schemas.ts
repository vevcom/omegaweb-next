import { Zpn } from '@/lib/fields/zpn'
import { JobType } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const jobAdDataFieldSchemas = z.object({
    companyId: z.number({
        errorMap: () => ({ message: 'Velg en bedrift' }),
    }).int().positive().int(),
    articleName: z.string().max(50, 'Maks lengde er 50 tegn').min(2, 'Minimum lengde er 2 tegn'),
    description: z.string().max(200, 'Maks lengde er 200 tegn').min(2, 'Minimum lengde er 2 tegn').or(z.literal('')),
    type: z.nativeEnum(JobType),
    applicationDeadline: Zpn.date({ label: 'Søknadsfrist' }),
    active: z.boolean(),
    location: z.string().optional(),
    rollingDueDate: z.boolean().default(false),
})

export const jobAdParamsFieldSchemas = z.object({
    id: z.number(),
    jobAdId: z.number(),
    companyId: z.number(),
    name: z.string().max(100, 'Maks lengde er 100 tegn').nullable(),
    type: z.nativeEnum(JobType).nullable(),
})
