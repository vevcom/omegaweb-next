import { JobType } from '@/prisma-generated-pn-types'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { FieldsOf } from '@/prisma/types'

export const jobAdType = {
    FULL_TIME: { label: 'Heltid' },
    PART_TIME: { label: 'Deltid' },
    INTERNSHIP: { label: 'Praksisplass' },
    OTHER: { label: 'Annet' },
    CONTRACT: { label: 'Kontrakt' },
} satisfies Record<JobType, { label: string }>

export const jobAdOptions = Object.values(JobType).map((opt): { value: JobType, label: string } => ({
    value: opt,
    label: jobAdType[opt].label
}))

export const activeJobAdOrdering = [
    { company: { sponsorTier: 'asc' } },
    { article: { createdAt: 'desc' } },
] as const satisfies Prisma.JobAdOrderByWithRelationInput[]

export const bestSponsorThenNewest = [
    ({ company }: FieldsOf<'JobAd'>) => company.sponsorTier.asc(),
    ({ article }: FieldsOf<'JobAd'>) => article.createdAt.desc(),
]
