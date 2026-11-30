import { Session } from '@/auth/session/Session'
// eslint-disable-next-line no-restricted-imports -- A test of the rule itself, which nothing else hands out.
import { ledgerTransactionContract } from '@/services/ledger/transactions/contract'
import { describe, expect, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'

const OWNER_ID = 1
const OTHER_ID = 2

const sessionWith = (permissions: Permission[]) => Session.fromJsObject({
    memberships: [],
    permissions,
    user: { id: OWNER_ID } as NonNullable<Parameters<typeof Session.fromJsObject>[0]['user']>,
})

const createRule = ledgerTransactionContract.create.authorizer

const ownedAccount = { userId: OWNER_ID, groupIds: [] }
const foreignAccount = { userId: OTHER_ID, groupIds: [] }

describe('ledgerTransactionContract.create', () => {
    const user = sessionWith(['LEDGER_USE'])
    const admin = sessionWith(['LEDGER_USE', 'LEDGER_ADMIN'])

    test('no debit entries takes only LEDGER_USE', () => {
        const authorizer = createRule.data({ debitLedgerAccountIds: [], accounts: [] })
        expect(authorizer.auth(user).authorized).toBe(true)
        expect(authorizer.auth(sessionWith([])).authorized).toBe(false)
    })

    test('debiting your own account is allowed', () => {
        const authorizer = createRule.data({ debitLedgerAccountIds: [10], accounts: [ownedAccount] })
        expect(authorizer.auth(user).authorized).toBe(true)
    })

    test('debiting the account of someone else takes LEDGER_ADMIN', () => {
        const authorizer = createRule.data({
            debitLedgerAccountIds: [10, 11],
            accounts: [ownedAccount, foreignAccount],
        })
        expect(authorizer.auth(user).authorized).toBe(false)
        expect(authorizer.auth(admin).authorized).toBe(true)
    })

    test('a debit against an account that does not resolve takes LEDGER_ADMIN', () => {
        const noneResolved = createRule.data({ debitLedgerAccountIds: [999], accounts: [] })
        expect(noneResolved.auth(user).authorized).toBe(false)
        expect(noneResolved.auth(admin).authorized).toBe(true)

        const oneMissing = createRule.data({ debitLedgerAccountIds: [10, 999], accounts: [ownedAccount] })
        expect(oneMissing.auth(user).authorized).toBe(false)
    })

    test('the same account debited twice is still one account to own', () => {
        const authorizer = createRule.data({ debitLedgerAccountIds: [10, 10], accounts: [ownedAccount] })
        expect(authorizer.auth(user).authorized).toBe(true)
    })

    test('a refusal names only the rule of its own case', () => {
        const permissionMessage = (permission: Permission) => `Du trenger tillatelse '${permission}' for å få tilgang`
        const messageOf = (data: Parameters<typeof createRule.data>[0], session: ReturnType<typeof sessionWith>) =>
            createRule.data(data).auth(session).getErrorMessage

        expect(messageOf({ debitLedgerAccountIds: [], accounts: [] }, sessionWith([])))
            .toBe(permissionMessage('LEDGER_USE'))
        expect(messageOf({ debitLedgerAccountIds: [999], accounts: [] }, user))
            .toBe(permissionMessage('LEDGER_ADMIN'))
        expect(messageOf({ debitLedgerAccountIds: [11], accounts: [foreignAccount] }, user))
            .toBe(`${permissionMessage('LEDGER_ADMIN')} eller Du har ikke tilgang til denne ressursen`)
        expect(messageOf({ debitLedgerAccountIds: [11], accounts: [foreignAccount] }, sessionWith([])))
            .toBe(`${permissionMessage('LEDGER_USE')} eller ${permissionMessage('LEDGER_USE')}`)
    })
})

describe('ledgerTransactionContract.read', () => {
    const party = sessionWith([])

    test('being party to one of the accounts is enough', () => {
        const authorizer = ledgerTransactionContract.read.authorizer.data({ accounts: [foreignAccount, ownedAccount] })
        expect(authorizer.auth(party).authorized).toBe(true)
    })

    test('being party to none of them takes LEDGER_ADMIN', () => {
        const foreignOnly = ledgerTransactionContract.read.authorizer.data({ accounts: [foreignAccount] })
        expect(foreignOnly.auth(party).authorized).toBe(false)
        expect(foreignOnly.auth(sessionWith(['LEDGER_ADMIN'])).authorized).toBe(true)

        expect(ledgerTransactionContract.read.authorizer.data({ accounts: [] }).auth(party).authorized).toBe(false)
    })
})
