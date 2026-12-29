import type { ExpandedImage } from '@/services/images/subservice/types'
import type { CareerFrontpageHighlight, Company, Event, JobAd } from '@/prisma-generated-pn-types'

export type ExpandedCareerFrontpageHighlight = Pick<CareerFrontpageHighlight, 'id' | 'start' | 'end'> & {
    event: Pick<Event, 'id' | 'kind' | 'name' | 'eventStart' | 'eventEnd' | 'published'> & {
        coverImage: { image: ExpandedImage | null },
    } | null,
    jobAd: Pick<JobAd, 'id' | 'articleName' | 'active'> & {
        company: Pick<Company, 'name'> & { logoImage: ExpandedImage | null },
    } | null,
}

/** What an administrator may choose to highlight. */
export type CareerFrontpageHighlightTargets = {
    events: Pick<Event, 'id' | 'kind' | 'name' | 'eventStart'>[],
    jobAds: (Pick<JobAd, 'id' | 'articleName'> & { company: Pick<Company, 'name'> })[],
}
