import '@ow-server-only'
import { ledgerAccountContract } from './contract'
import { ownershipOf, resolveAccountOwnership, resolveAccountsOwnership, withOwners } from './resolveOwnership'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation } from '@/services/serviceOperation'
import { and, optionalFilters, or } from '@prisma/orm-postgres/orm-client'
import type { Balance, BalanceRecord, ExpandedLedgerAccount } from './types'
import type { LedgerAccountOwnership } from './ownership'
import type { LedgerAccount, LedgerAccountType, Prisma } from '@/prisma-generated-pn-types'

export const ledgerAccountOperations = {
    /**
     * Creates a new GROUP ledger account. USER accounts are created automatically alongside
     * their User (see userOperations.create and friends) and can't be created through here.
     *
     * @param data.groupIds The IDs of the groups to create the account for.
     *
     * @returns The created account.
     */
    create: defineOperation(ledgerAccountContract.create, {
        read: false,
        operation: async ({ prisma, data }): Promise<LedgerAccount> => prisma8Of(prisma).orm.public.LedgerAccount.create({
            type: 'GROUP',
            name: data.name,
            groups: groups => (data.groupIds?.length ? groups.create(data.groupIds.map(groupId => ({ groupId }))) : []),
            payoutAccountNumber: data.payoutAccountNumber,
            frozen: data.frozen,
        }),
    }),

    /**
     * Reads details of a ledger account by ledger account id, user id, or group id.
     *
     * **Note**: The balance of an account is not included in the response.
     * Use the `calculateBalance` method to get the balance.
     *
     * @param params.userId The ID of the user to read the account for.
     * @param params.ledgerAccountId The ID of the ledger account to read.
     *
     * @returns The account details.
     */
    read: defineOperation(ledgerAccountContract.read, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            accounts: [await resolveAccountOwnership(prisma, params)],
        }),
        operation: async ({ prisma, params }): Promise<ExpandedLedgerAccount> => {
            const { ledgerAccountId, userId } = params
            const account = await prisma8Of(prisma).orm.public.LedgerAccount
                .with(optionalFilters({ id: ledgerAccountId }))
                .with(accounts => userId !== undefined && accounts.where(({ user }) => user.some({ id: userId })))
                .with(withOwners)
                .firstOrThrow()

            return expandLedgerAccount(account)
        },
    }),

    /**
     * Reads all ledger accounts matching any of the given filters. An account is included if it
     * matches at least one of `ledgerAccountIds`, `userIds` or `groupIds`: this is a batch fetch
     * by several kinds of key, not a narrowing search, so the filters combine with OR, not AND.
     *
     * **Note**: The balance of the accounts are not included in the response.
     * Use the `calculateBalances` method to get the balances.
     *
     * @param params.ledgerAccountIds IDs of specific ledger accounts to include.
     * @param params.userIds IDs of users whose account should be included.
     * @param params.groupIds IDs of groups whose accounts should be included.
     *
     * @returns List of account details, without duplicates even when an account
     * matches more than one filter (e.g. it's shared by two requested groups).
     */
    readMany: defineOperation(ledgerAccountContract.readMany, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            accounts: await resolveAccountsOwnership(prisma, params),
        }),
        operation: async ({ prisma, params }): Promise<LedgerAccount[]> => {
            const { ledgerAccountIds = [], userIds = [], groupIds = [] } = params

            return await prisma8Of(prisma).orm.public.LedgerAccount
                .where(account => or(
                    account.id.in(ledgerAccountIds),
                    account.user.some(user => user.id.in(userIds)),
                    account.groups.some(group => group.groupId.in(groupIds)),
                ))
                .orderBy(account => account.id.asc())
                .all()
        }
    }),

    /**
     * Reads every account the caller has access to: all of them with LEDGER_ADMIN, otherwise the
     * caller's own account and the accounts of the groups it is an active member of. Lets a page
     * list the accounts a user may act on without knowing that authorizer rule.
     *
     * **Note**: The balance of the accounts are not included in the response.
     * Use the `calculateBalances` method to get the balances.
     *
     * @param params.includeGroupAccounts Whether GROUP accounts are included.
     * @param params.includeUserAccounts Whether USER accounts are included.
     *
     * @returns List of account details.
     */
    readAccessible: defineOperation(ledgerAccountContract.readAccessible, {
        read: true,
        operation: async ({ prisma, params }, owner?: LedgerAccountOwnership): Promise<ExpandedLedgerAccount[]> => {
            const types: LedgerAccountType[] = [
                ...(params.includeGroupAccounts ? ['GROUP' as const] : []),
                ...(params.includeUserAccounts ? ['USER' as const] : []),
            ]

            const accounts = await prisma8Of(prisma).orm.public.LedgerAccount
                .where(account => account.type.in(types))
                .with(ofTypes => owner && ofTypes.where(account => or(
                    ...(owner.userId !== null ? [account.user.some({ id: owner.userId })] : []),
                    account.groups.some(group => group.groupId.in(owner.groupIds)),
                )))
                .orderBy(account => account.id.asc())
                .with(withOwners)
                .all()

            return accounts.map(expandLedgerAccount)
        }
    }),

    readPage: defineOperation(ledgerAccountContract.readPage, {
        read: true,
        operation: async ({ params: { paging }, prisma }): Promise<(LedgerAccount & { balance: Balance })[]> => {
            const { page, details: { accountType } } = paging
            const accounts = await prisma8Of(prisma).orm.public.LedgerAccount
                .with(optionalFilters({ type: accountType }))
                .orderBy([account => account.createdAt.desc(), account => account.id.desc()])
                .with(sorted => page.cursor && sorted.cursor(page.cursor))
                .limit(page.pageSize)
                .all()

            const balances = accounts.length > 0
                ? await ledgerAccountOperations.calculateBalances.internalCall({
                    params: { ledgerAccountIds: accounts.map(account => account.id) },
                })
                : {}

            return accounts.map(account => ({ ...account, balance: balances[account.id] }))
        }
    }),

    /**
     * Updates a ledger account with the given data.
     *
     * @param params.userId The ID of the user whose account to update.
     * @param params.ledgerAccountId The ID of the account to update.
     * @param data The data to update the account with.
     *
     * @returns The updated account.
     */
    update: defineOperation(ledgerAccountContract.update, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            accounts: [await resolveAccountOwnership(prisma, params)],
        }),
        operation: async ({ prisma, params, data, caller }): Promise<LedgerAccount> => {
            const account = await ledgerAccountOperations.read({ params, caller })
            return writeAccountUpdate(prisma, account.id, data)
        }
    }),

    /**
     * Updates an account's group links and/or unfreezes it - the changes that take LEDGER_ADMIN
     * on top of ownership, split out from update (see its entry in the contract).
     *
     * @param params.userId The ID of the user whose account to update.
     * @param params.ledgerAccountId The ID of the account to update.
     * @param data The data to update the account with.
     *
     * @returns The updated account.
     */
    updateAsAdmin: defineOperation(ledgerAccountContract.updateAsAdmin, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            accounts: [await resolveAccountOwnership(prisma, params)],
        }),
        operation: async ({ prisma, params, data, caller }): Promise<LedgerAccount> => {
            const account = await ledgerAccountOperations.read({ params, caller })
            return writeAccountUpdate(prisma, account.id, data)
        }
    }),

    /**
     * Calculates the live balance and fees of every matching account: SUCCEEDED entries and PENDING
     * debits, which reserve their funds.
     *
     * @warning An account that does not exist is treated as having a balance of zero.
     *
     * @param params.ledgerAccountIds IDs of specific ledger accounts to include.
     * @param params.userIds IDs of users whose account should be included.
     * @param params.groupIds IDs of groups whose accounts should be included.
     *
     * @returns The balances of the ledger accounts.
     */
    calculateBalances: defineOperation(ledgerAccountContract.calculateBalances, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            accounts: await resolveAccountsOwnership(prisma, params),
        }),
        operation: async ({ prisma, params }): Promise<BalanceRecord> => {
            // Skip resolving userIds/groupIds to ledger account IDs when ledgerAccountIds
            // alone was given, since there is then nothing to resolve.
            const ids = params.userIds?.length || params.groupIds?.length
                ? (await ledgerAccountOperations.readMany.internalCall({
                    params: {
                        ledgerAccountIds: params.ledgerAccountIds,
                        userIds: params.userIds,
                        groupIds: params.groupIds,
                    },
                })).map(account => account.id)
                : params.ledgerAccountIds ?? []

            const balanceArray = await prisma8Of(prisma).orm.public.LedgerEntry
                .where(({ ledgerAccountId }) => ledgerAccountId.in(ids))
                .where(({ ledgerTransaction, funds, fees }) => or(
                    // Every entry counts once its transaction has succeeded.
                    ledgerTransaction.some({ state: 'SUCCEEDED' }),
                    // A debit, taking funds or fees, also counts while its transaction is pending.
                    // This is our way of reserving the funds until the transaction is complete.
                    and(ledgerTransaction.some({ state: 'PENDING' }), or(funds.lt(0), fees.lt(0))),
                ))
                .groupBy('ledgerAccountId')
                .aggregate(sums => ({ funds: sums.sum('funds'), fees: sums.sum('fees') }))

            // Convert the array to an object as it's more convenient for lookups and
            // replace all nulls with zeros to handle accounts with no entries yet.
            // Set the balance of accounts that have no entries to zero.
            const balanceRecord = Object.fromEntries([
                ...ids.map((id): [number, Balance] => [id, { amount: 0, fees: 0 }]),
                ...balanceArray.map((balance): [number, Balance] => [
                    balance.ledgerAccountId,
                    {
                        amount: balance.funds ?? 0,
                        fees: balance.fees ?? 0
                    }
                ])
            ])

            return balanceRecord
        }
    }),

    /**
     * Calcultates the balance of a single account. Under the hood it simply uses `calculateBalances`.
     *
     * @param params.userId The ID of the user whose account to calculate the balance for.
     * @param params.ledgerAccountId The ID of the account to calculate the balance for.
     *
     * @returns The balance of the ledger account.
     */
    calculateBalance: defineOperation(ledgerAccountContract.calculateBalance, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            accounts: [await resolveAccountOwnership(prisma, params)],
        }),
        operation: async ({ params }): Promise<Balance> => {
            const account = await ledgerAccountOperations.read.internalCall({
                params: { userId: params.userId, ledgerAccountId: params.ledgerAccountId },
            })

            const balances = await ledgerAccountOperations.calculateBalances.internalCall({
                params: { ledgerAccountIds: [account.id] },
            })

            return balances[account.id]
        }
    }),
} as const

function expandLedgerAccount(
    { user, groups, ...account }: LedgerAccount & Parameters<typeof ownershipOf>[0]
): ExpandedLedgerAccount {
    const ownership = ownershipOf({ user, groups })
    return { ...account, groupIds: ownership.groupIds, ownership }
}

/** The actual write behind both update and updateAsAdmin - only the authorizer and the data each
 * may touch differ between them. */
async function writeAccountUpdate(
    prisma: Prisma.TransactionClient,
    accountId: number,
    { addGroupIds = [], removeGroupIds = [], ...scalarData }: {
        name?: string,
        payoutAccountNumber?: string,
        frozen?: boolean,
        addGroupIds?: number[],
        removeGroupIds?: number[],
    },
): Promise<LedgerAccount> {
    return orNotFound(prisma8Of(prisma).orm.public.LedgerAccount.whereUnique({ id: accountId }).updateFirst({
        ...scalarData,
        // Only the given group ids are touched, so concurrent updates to different groups don't
        // clobber each other.
        groups: groups => [
            ...(removeGroupIds.length ? [groups.where(({ groupId }) => groupId.in(removeGroupIds)).deleteAll()] : []),
            ...(addGroupIds.length
                ? [groups.create(addGroupIds.map(groupId => ({ groupId })), { onConflict: 'skip' })]
                : []),
        ],
    }))
}
