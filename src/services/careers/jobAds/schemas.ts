import { Zpn } from '@/lib/fields/zpn'
import { JobType } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const jobAdDataFieldSchemas = z.object({
    companyId: z.number({
        errorMap: () => ({ message: 'Velg en bedrift' }),
    }).int().positive().int(),
    articleName: z.string().max(50).min(2),
    description: z.string().max(200).min(2).or(z.literal('')),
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
    name: z.string().max(100, 'Kan være høyst 100 tegn').nullable(),
    type: z.nativeEnum(JobType).nullable(),
})
