import { articleRelationsIncluder } from '@/cms/articles/constants'
import { JobAdDeadlineKind, JobType } from '@/prisma-generated-pn-types'
import { logoIncluder } from '@/services/careers/companies/constants'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { JobAd, Prisma } from '@/prisma-generated-pn-types'

/** Far more ads than a company has, or one page of the archive. */
export const maxStatisticsPerRead = 1000

export const jobAdType = {
    FULL_TIME: { label: 'Heltid' },
    PART_TIME: { label: 'Deltid' },
    INTERNSHIP: { label: 'Praksisplass' },
    SUMMER_JOB: { label: 'Sommerjobb' },
    OTHER: { label: 'Annet' },
    CONTRACT: { label: 'Kontrakt' },
} satisfies Record<JobType, { label: string }>

export const jobAdDeadlineKind = {
    DATE: { label: 'Dato' },
    AS_SOON_AS_POSSIBLE: { label: 'Snarest' },
    ROLLING: { label: 'Løpende' },
} satisfies Record<JobAdDeadlineKind, { label: string }>

export const articleAndCompanyIncluder = {
    article: {
        include: articleRelationsIncluder
    },
    company: {
        include: logoIncluder,
    },
    applyLink: true,
} as const satisfies Prisma.JobAdInclude

export const simpleArticleAndCompanyIncluder = {
    company: {
        select: {
            name: true,
            sponsorTier: true,
            ...logoIncluder,
        }
    },
    article: {
        include: {
            coverImage: {
                include: {
                    image: { include: expandedImageIncluder }
                }
            }
        }
    }
} as const satisfies Prisma.JobAdInclude

export const jobAdOptions = Object.values(JobType).map((opt): { value: JobType, label: string } => ({
    value: opt,
    label: jobAdType[opt].label
}))

export const jobAdDeadlineKindOptions = Object.values(JobAdDeadlineKind).map(
    (kind): { value: JobAdDeadlineKind, label: string } => ({
        value: kind,
        label: jobAdDeadlineKind[kind].label,
    })
)

/** What whether a job ad is active is worked out from, see `withActive`. */
export const jobAdActivitySelection = {
    deadlineKind: true,
    applicationDeadline: true,
    lastActiveDay: true,
    archived: true,
} as const satisfies Prisma.JobAdSelect

const updatedAt = { select: { updatedAt: true } } as const

/** A write to a part of an article changes only the part's own `updatedAt`, and a part that is removed changes none. */
export const jobAdChangeSelection = {
    id: true,
    articleName: true,
    updatedAt: true,
    article: {
        select: {
            updatedAt: true,
            coverImage: updatedAt,
            articleSections: {
                select: { updatedAt: true, cmsParagraph: updatedAt, cmsImage: updatedAt, cmsLink: updatedAt },
            },
        },
    },
} as const satisfies Prisma.JobAdSelect

export const activeJobAdOrdering = [
    { company: { sponsorTier: 'asc' } },
    { article: { createdAt: 'desc' } },
] as const satisfies Prisma.JobAdOrderByWithRelationInput[]

export const inactiveJobAdPageOrder: SortKeys<
    Pick<JobAd, 'id'>,
    Prisma.JobAdWhereInput,
    Prisma.JobAdOrderByWithRelationInput
> = [
    { cursor: 'id', column: <At>(id: At) => ({ id }) },
]
