import type { ownershipIncluder } from './constants'
import type { ExpandedLedgerAccount } from './types'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Prisma } from '@/prisma-generated-pn-types'

export const ledgerAccountLib = {
    nameOf,
    ownedWhere,
    expand,
} as const

/** What an account is called. One without a name, or with an empty or a blank one, is called `unnamed`. */
function nameOf(
    { id, name }: { id: number, name: string | null },
    unnamed = `Konto ${id}`,
) {
    return name?.trim() || unnamed
}

/**
 * The filter matching the accounts the session owns, as `ledgerAccountAccess` counts
 * ownership: the session user's own account and those of the groups it is an active member of.
 */
function ownedWhere(session: SessionMaybeUser): Prisma.LedgerAccountWhereInput {
    const groupIds = session.memberships.filter(membership => membership.active).map(membership => membership.groupId)
    return {
        OR: [
            ...(session.user !== null ? [{ user: { id: session.user.id } }] : []),
            { groups: { some: { groupId: { in: groupIds } } } },
        ],
    }
}

function expand(
    { user, groups, ...account }: Prisma.LedgerAccountGetPayload<{ include: typeof ownershipIncluder }>
): ExpandedLedgerAccount {
    const groupIds = groups.map(group => group.groupId)
    return { ...account, groupIds, ownership: { userId: user?.id ?? null, groupIds } }
}
