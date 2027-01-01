import { articleRelationsIncluder } from '@/cms/articles/constants'
import { cmsImageIncluder } from '@/cms/images/constants'
import type { Prisma } from '@/prisma-generated-pn-types'

/** What `revueLib.shownToAll` takes, which decides what everyone is shown. */
export const shownRevueSelector = {
    id: true,
    year: true,
    name: true,
    releaseTime: true,
    themeBackground: true,
    themePrimary: true,
    themeSecondary: true,
    themeAccent: true,
    themeSecret: true,
} as const satisfies Prisma.RevueSelect

export const revueCardSelector = {
    ...shownRevueSelector,
    article: { select: { coverImage: { include: cmsImageIncluder } } },
} as const satisfies Prisma.RevueSelect

export const revueExpandedIncluder = {
    article: { include: articleRelationsIncluder },
} as const satisfies Prisma.RevueInclude

/** The teaser is found under its revue, so no page shows its name. */
export const teaserArticleName = 'Teaser'
