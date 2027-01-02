import type { Prisma } from '@/prisma-generated-pn-types'

export const ownershipIncluder = {
    user: { select: { id: true } },
    groups: { select: { groupId: true } },
} as const satisfies Prisma.LedgerAccountInclude
