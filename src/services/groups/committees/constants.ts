import { expandedImageIncluder, svgExtensions } from '@/services/images/subservice/constants'
import { socialInputsSelection } from '@/services/socialIcons/constants'
import type { Prisma } from '@/prisma-generated-pn-types'

export const committeeLogoExtensions = svgExtensions

export const committeeLogoIncluder = {
    logoImage: { include: expandedImageIncluder },
    group: { select: { pensioned: true } },
} satisfies Prisma.CommitteeInclude

export const committeeExpandedIncluder = {
    ...committeeLogoIncluder,
    committeeArticle: {
        include: {
            coverImage: {
                include: {
                    image: { include: expandedImageIncluder },
                }
            }
        }
    },
    group: true,
    socialIcons: { select: socialInputsSelection },
} satisfies Prisma.CommitteeInclude
