import {
    ledgerAccountDataFieldSchemas,
    ledgerAccountParamsFieldSchemas,
    ledgerAccountsOfAnyKey,
    oneLedgerAccount,
} from './schemas'
import { ledgerAccountAccess } from './ownership'
import { ledgerAccountLib } from './lib'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'

// Needs `{ accounts: LedgerAccountOwnership[] }` supplied via `.data()`.
const ownsEveryAccount = ledgerAccountAccess('LEDGER_ADMIN')

// Reads are exempt from LEDGER_USE: users can always see their own accounts even if the ledger
// is otherwise disabled. Mutations require LEDGER_USE, plus ownership whenever they act on a
// specific account.
export const ledgerAccountContract = defineContract('ledgerAccounts', {
    // USER accounts are created automatically alongside their User, not through this operation
    // (see operations.ts's create). A GROUP account has no owning user to fall back on, so this
    // is LEDGER_ADMIN only.
    create: {
        data: ledgerAccountDataFieldSchemas.pick({
            name: true,
            groupIds: true,
            payoutAccountNumber: true,
            frozen: true,
        }).partial().extend({
            name: z.string().trim().min(1, 'Navnet kan ikke være tomt'),
        }),
        authorizer: Require.permission('LEDGER_ADMIN'),
    },

    read: {
        params: oneLedgerAccount,
        authorizer: ownsEveryAccount,
    },

    readMany: {
        params: ledgerAccountsOfAnyKey,
        authorizer: ownsEveryAccount,
    },

    // Lists rather than checks: a user gets its own accounts through the filter, LEDGER_ADMIN
    // every account, unfiltered.
    readAccessible: {
        params: ledgerAccountParamsFieldSchemas.pick({
            includeGroupAccounts: true,
            includeUserAccounts: true,
        }),
        authorizer: Require.permission('LEDGER_ADMIN').or().user()
            .filter(({ session }) => ledgerAccountLib.ownedWhere(session)),
    },

    // Browses every account with no owner filter, so this is LEDGER_ADMIN only, not exempt.
    readPage: {
        params: readPageInputSchemaObject(
            ledgerAccountParamsFieldSchemas.pick({
                createdAt: true,
                id: true,
            }),
            ledgerAccountParamsFieldSchemas.pick({
                accountType: true,
            }),
        ),
        authorizer: Require.permission('LEDGER_ADMIN'),
    },

    // An owner may rename their account, set its payout account number, and freeze it, which only
    // stops spending - ownership plus LEDGER_USE is enough. The data schema keeps this operation
    // from ever expressing an unfreeze, so nothing here needs to re-check that itself: frozen is
    // narrowed to the literal true, so the schema itself refuses an unfreeze attempt.
    update: {
        params: oneLedgerAccount,
        data: ledgerAccountDataFieldSchemas.pick({
            name: true,
            payoutAccountNumber: true,
        }).extend({
            frozen: z.literal(true).optional(),
        }).partial(),
        authorizer: Require.permission('LEDGER_USE').allOf(ownsEveryAccount),
    },

    // Changing an account's group links (which decide who owns it - ledgerAccountAccess treats an
    // owning group's members as owners) or unfreezing it (so an account an admin froze stays
    // frozen) takes LEDGER_ADMIN on top of ownership, even for a caller who owns the account.
    // Require.allOf rather than chaining onto the ownership chain: chaining would add LEDGER_ADMIN
    // to its last group only.
    updateAsAdmin: {
        params: oneLedgerAccount,
        data: ledgerAccountDataFieldSchemas.pick({
            frozen: true,
            addGroupIds: true,
            removeGroupIds: true,
        }).partial(),
        authorizer: Require.allOf(
            Require.permission('LEDGER_USE').allOf(ownsEveryAccount),
            Require.permission('LEDGER_ADMIN'),
        ),
    },

    calculateBalances: {
        params: ledgerAccountsOfAnyKey,
        authorizer: ownsEveryAccount,
    },

    calculateBalance: {
        params: oneLedgerAccount,
        authorizer: ownsEveryAccount,
    },
})
