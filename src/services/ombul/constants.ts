import { expandedImageIncluder, rasterExtensions } from '@/services/images/subservice/constants'
import type { Prisma } from '@/prisma-generated-pn-types'

export const ombulFileExtensions = ['pdf'] as const
export const ombulFileSizeMb = 50
export const maxOmbulFileSize = ombulFileSizeMb * 1024 * 1024

export const ombulCoverExtensions = rasterExtensions

export const expandedOmbulIncluder = {
    coverImage: { include: expandedImageIncluder },
    paragraph: true,
} as const satisfies Prisma.OmbulInclude

/** Newest first: by year, then by issue within the year. */
export const ombulOrderBy: Prisma.OmbulOrderByWithRelationInput[] = [
    { year: 'desc' },
    { issueNumber: 'desc' },
]
