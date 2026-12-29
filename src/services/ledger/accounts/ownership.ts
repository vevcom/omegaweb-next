import { Require } from '@/auth/authorizer/Require'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

export type LedgerAccountOwnership = {
    userId: number | null,
    groupIds: number[],
}

const ownsOrIsMemberOf = (session: SessionMaybeUser, account: LedgerAccountOwnership) =>
    (session.user !== null && session.user.id === account.userId) ||
    session.memberships.some(membership => membership.active && account.groupIds.includes(membership.groupId))

/**
 * Authorized if the session holds `permission`, or passes the ownership check below. Needs
 * `{ accounts: LedgerAccountOwnership[] }` supplied via `.data()`.
 *
 * `mode: 'ALL'` (default) requires every account in `accounts` to individually pass ownership.
 * Use for a transaction with several debited accounts: all of them must be safe to debit.
 *
 * `mode: 'ANY'` requires only one account in `accounts` to pass. Use when being a party to a
 * single account is enough, e.g. reading a transaction you took part in.
 *
 * With no accounts at all there is nothing to own, and only `permission` passes.
 */
export function ledgerAccountAccess(permission: Permission, opts?: { mode?: 'ALL' | 'ANY' }) {
    return Require.permission(permission).or().ownership<{ accounts: LedgerAccountOwnership[] }>(
        ({ session, accounts }) => (
            opts?.mode === 'ANY'
                ? accounts.some(account => ownsOrIsMemberOf(session, account))
                : accounts.length > 0 && accounts.every(account => ownsOrIsMemberOf(session, account))
        )
    )
}

/**
 * Who a session owns accounts as, as {@link ledgerAccountAccess} counts ownership: the session user
 * itself, and the groups it is an active member of.
 */
export function ownerOf(session: SessionMaybeUser): LedgerAccountOwnership {
    return {
        userId: session.user?.id ?? null,
        groupIds: session.memberships.filter(membership => membership.active).map(membership => membership.groupId),
    }
}
