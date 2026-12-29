import type {
    ApplicationPeriod,
    CmsLink,
    CmsParagraph,
    Committee,
    CommitteeParticipationInApplicationPeriod,
} from '@/prisma-generated-pn-types'
import type { ExpandedImage } from '@/services/images/subservice/types'

type Participation = CommitteeParticipationInApplicationPeriod & {
    paragraph: CmsParagraph,
    videoLink: CmsLink,
    // The logo is the shared default when the committee has none of its own.
    committee: Committee & { logoImage: ExpandedImage },
}

export type ExpandedApplicationPeriod = ApplicationPeriod & {
    committeesParticipating: Participation[],
}
