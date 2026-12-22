import { Session } from '@/auth/session/Session'
// eslint-disable-next-line no-restricted-imports -- A test of the authorizer itself, which nothing else hands out.
import { ledgerAccountContract } from '@/services/ledger/accounts/contract'
import { describe, expect, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'

const OWNER_ID = 1

const sessionWith = (permissions: Permission[]) => Session.fromJsObject({
    memberships: [],
    permissions,
    user: { id: OWNER_ID } as NonNullable<Parameters<typeof Session.fromJsObject>[0]['user']>,
})

const ownedAccount = { userId: OWNER_ID, groupIds: [] }
const foreignAccount = { userId: OWNER_ID + 1, groupIds: [] }

describe('ledgerAccountContract.read', () => {
    const owner = sessionWith([])
    const admin = sessionWith(['LEDGER_ADMIN'])

    test('takes ownership of every account, or LEDGER_ADMIN', () => {
        expect(ledgerAccountContract.read.authorizer.data({ accounts: [ownedAccount] }).auth(owner).authorized).toBe(true)

        const withForeign = ledgerAccountContract.read.authorizer.data({ accounts: [ownedAccount, foreignAccount] })
        expect(withForeign.auth(owner).authorized).toBe(false)
        expect(withForeign.auth(admin).authorized).toBe(true)
    })

    test('no accounts at all takes LEDGER_ADMIN', () => {
        const authorizer = ledgerAccountContract.read.authorizer.data({ accounts: [] })
        expect(authorizer.auth(owner).authorized).toBe(false)
        expect(authorizer.auth(admin).authorized).toBe(true)
    })
})

describe('ledgerAccountContract.update', () => {
    const owner = sessionWith(['LEDGER_USE'])
    const admin = sessionWith(['LEDGER_USE', 'LEDGER_ADMIN'])

    test('an owner may update their own account - name, payout number, freezing', () => {
        const authorizer = ledgerAccountContract.update.authorizer.data({ accounts: [ownedAccount] })
        expect(authorizer.auth(owner).authorized).toBe(true)
        expect(authorizer.auth(sessionWith([])).authorized).toBe(false)
    })

    test('the account of someone else takes LEDGER_ADMIN', () => {
        const authorizer = ledgerAccountContract.update.authorizer.data({ accounts: [foreignAccount] })
        expect(authorizer.auth(owner).authorized).toBe(false)
        expect(authorizer.auth(admin).authorized).toBe(true)
    })
})

describe('ledgerAccountContract.updateAsAdmin', () => {
    const owner = sessionWith(['LEDGER_USE'])
    const admin = sessionWith(['LEDGER_USE', 'LEDGER_ADMIN'])

    test('changing group links or unfreezing takes LEDGER_ADMIN even of the owner', () => {
        const authorizer = ledgerAccountContract.updateAsAdmin.authorizer.data({ accounts: [ownedAccount] })
        expect(authorizer.auth(owner).authorized).toBe(false)
        expect(authorizer.auth(admin).authorized).toBe(true)
        expect(authorizer.auth(sessionWith(['LEDGER_ADMIN'])).authorized).toBe(false)
    })
})
