import type {
    careerFrontpageHighlightSelection,
    highlightableEventSelection,
    highlightableJobAdSelection,
} from './constants'
import type { Prisma } from '@/prisma-generated-pn-types'

type StoredHighlight = Prisma.CareerFrontpageHighlightGetPayload<{
    select: typeof careerFrontpageHighlightSelection,
}>

/** A highlight with its job ad as everyone may read it, see `withActive`. */
export type ExpandedCareerFrontpageHighlight = Omit<StoredHighlight, 'jobAd'> & {
    jobAd: Omit<NonNullable<StoredHighlight['jobAd']>, 'lastActiveDay'> & { active: boolean } | null,
}

/** What an administrator may choose to highlight. */
export type CareerFrontpageHighlightTargets = {
    events: Prisma.EventGetPayload<{ select: typeof highlightableEventSelection }>[],
    jobAds: Prisma.JobAdGetPayload<{ select: typeof highlightableJobAdSelection }>[],
}
