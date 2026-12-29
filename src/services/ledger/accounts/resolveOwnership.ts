import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { linked } from '@/prisma/linked'
import { prisma as root } from '@/prisma-pn-client-instance'
import type { LedgerAccountOwnership } from './ownership'
import type { Prisma } from '@/prisma-generated-pn-client'

/** Includes what {@link ownershipOf} takes. */
export const withOwners = prisma8Of(root).orm.public.LedgerAccount.fragment(accounts => accounts
    .include('user', user => user.select('id'))
    .include('groups', groups => groups.select('groupId')))

/**
 * Resolves the owning user and owning groups of one ledger account, for authorizers to check
 * access against. Skips the database when only `userId` is given, since that ID is itself the
 * ownership fact.
 *
 * @warning Does not confirm the account exists. Returns empty ownership if it doesn't. Callers
 * that need existence checked must still use `ledgerAccountOperations.read` themselves.
 */
export async function resolveAccountOwnership(
    prisma: Prisma.TransactionClient,
    params: { userId?: number, ledgerAccountId?: number },
): Promise<LedgerAccountOwnership> {
    if (params.ledgerAccountId === undefined) {
        return { userId: params.userId ?? null, groupIds: [] }
    }

    const account = await prisma8Of(prisma).orm.public.LedgerAccount
        .whereUnique({ id: params.ledgerAccountId })
        .with(withOwners)
        .select('id')
        .first()

    return account ? ownershipOf(account) : { userId: null, groupIds: [] }
}

/**
 * Same as {@link resolveAccountOwnership}, for a batch of accounts matching any of
 * `ledgerAccountIds`, `userIds` or `groupIds`.
 */
export async function resolveAccountsOwnership(
    prisma: Prisma.TransactionClient,
    params: { ledgerAccountIds?: number[], userIds?: number[], groupIds?: number[] },
): Promise<LedgerAccountOwnership[]> {
    const ownerships: LedgerAccountOwnership[] = [
        ...(params.userIds ?? []).map((userId): LedgerAccountOwnership => ({ userId, groupIds: [] })),
        ...(params.groupIds ?? []).map(groupId => ({ userId: null, groupIds: [groupId] })),
    ]

    if (params.ledgerAccountIds?.length) {
        const ids = params.ledgerAccountIds
        const accounts = await prisma8Of(prisma).orm.public.LedgerAccount
            .where(account => account.id.in(ids))
            .with(withOwners)
            .select('id')
            .all()

        ownerships.push(...accounts.map(ownershipOf))
    }

    return ownerships
}

/**
 * Resolves the owners of a transaction's accounts, for authorizers. Returns no ownerships if the
 * transaction doesn't exist.
 */
export async function resolveTransactionAccounts(
    prisma: Prisma.TransactionClient,
    transactionId: number,
): Promise<LedgerAccountOwnership[]> {
    const transaction = await prisma8Of(prisma).orm.public.LedgerTransaction
        .whereUnique({ id: transactionId })
        .select('id')
        .include('ledgerEntries', entries => entries
            .select('id')
            .include('ledgerAccount', account => account.with(withOwners).select('id')))
        .first()

    return (transaction?.ledgerEntries ?? [])
        .map(entry => ownershipOf(linked('LedgerEntry', entry).ledgerAccount))
}

export function ownershipOf(
    { user, groups }: { user: { id: number } | null, groups: { groupId: number }[] }
): LedgerAccountOwnership {
    return { userId: user?.id ?? null, groupIds: groups.map(({ groupId }) => groupId) }
}
