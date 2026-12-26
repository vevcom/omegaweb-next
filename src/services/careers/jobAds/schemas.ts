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
    articleName: z.string().max(50, 'Maks lengde er 50 tegn').min(2, 'Minimum lengde er 2 tegn'),
    description: z.string().max(200, 'Maks lengde er 200 tegn').min(2, 'Minimum lengde er 2 tegn').or(z.literal('')),
    type: z.nativeEnum(JobType),
    applyLink: z.string().trim().pipe(z.union([
        z.literal('').transform(() => null),
        z.string().max(2000, 'Søknadslenken kan ikke være lengre enn 2000 tegn')
            .url('Søknadslenken må være en full URL, f.eks. https://omega.ntnu.no')
            .regex(/^https:\/\//i, 'Søknadslenken må starte med https://'),
    ])).nullish(),
    deadlineKind: z.nativeEnum(JobAdDeadlineKind),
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
    name: z.string().max(100, 'Maks lengde er 100 tegn').nullable(),
    type: z.nativeEnum(JobType).nullable(),
})
