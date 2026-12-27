import { LedgerAccountType } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const ledgerAccountDataFieldSchemas = z.object({
    // Display name for the account. Only meaningful for GROUP accounts (see LedgerAccount.name).
    // An emptied one is stored as none, and one left out is not changed.
    name: z.string().trim().transform(name => name || null).optional(),
    groupIds: z.number().array().optional(),
    payoutAccountNumber: z.string().optional(),
    frozen: z.boolean(),
    addGroupIds: z.number().array().optional(),
    removeGroupIds: z.number().array().optional(),
})

export const ledgerAccountParamsFieldSchemas = z.object({
    id: z.number(),
    createdAt: z.date(),
    userId: z.number().optional(),
    ledgerAccountId: z.number().optional(),
    ledgerAccountIds: z.number().array().optional(),
    userIds: z.number().array().optional(),
    groupIds: z.number().array().optional(),
    accountType: z.nativeEnum(LedgerAccountType).optional(),
    includeGroupAccounts: z.boolean(),
    includeUserAccounts: z.boolean(),
})

/** One account is identified by its own id or by its owning user. */
export const oneLedgerAccount = ledgerAccountParamsFieldSchemas.pick({
    userId: true,
    ledgerAccountId: true,
}).refine(
    ({ userId, ledgerAccountId }) => userId !== undefined || ledgerAccountId !== undefined,
    'Enten bruker-ID eller konto-ID må være oppgitt.',
)

/** A batch of accounts needs at least one non-empty id list to match against. */
export const ledgerAccountsOfAnyKey = ledgerAccountParamsFieldSchemas.pick({
    ledgerAccountIds: true,
    userIds: true,
    groupIds: true,
}).refine(
    ({ ledgerAccountIds, userIds, groupIds }) => Boolean(ledgerAccountIds?.length || userIds?.length || groupIds?.length),
    'Minst én konto-ID, bruker-ID eller gruppe-ID må være oppgitt.',
)
