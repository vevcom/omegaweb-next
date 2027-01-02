import { maxStatisticsPerRead } from './constants'
import { Zpn } from '@/lib/fields/zpn'
import { JobAdDeadlineKind, JobType } from '@/prisma-generated-pn-types'
import { z } from 'zod'

// As large as the column of an id, so a number no ad can have is refused before the database is asked.
const jobAdId = z.number().int().positive().max(2 ** 31 - 1)

export const jobAdDataFieldSchemas = z.object({
    companyId: z.number({
        errorMap: () => ({ message: 'Velg en bedrift' }),
    }).int().positive().int(),
    articleName: z.string().max(50).min(2),
    description: z.string().max(200).min(2).or(z.literal('')),
    type: z.nativeEnum(JobType),
    deadlineKind: z.nativeEnum(JobAdDeadlineKind),
    // Both are days. A form writes midnight in UTC, and any other instant stands for its day in Norwegian time.
    applicationDeadline: Zpn.date({ label: 'Søknadsfrist' }).optional(),
    lastActiveDay: Zpn.date({ label: 'Siste aktive dag' }).optional(),
    archived: z.boolean(),
    location: z.string().optional(),
})

export const jobAdParamsFieldSchemas = z.object({
    id: z.number(),
    jobAdId: z.number(),
    companyId: z.number(),
    ids: z.array(jobAdId).max(maxStatisticsPerRead),
    countedId: jobAdId,
    countedIds: z.array(jobAdId).max(100),
    name: z.string().max(100, 'Kan være høyst 100 tegn').nullable(),
    type: z.nativeEnum(JobType).nullable(),
})
