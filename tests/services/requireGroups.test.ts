import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { writtenAs } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'

const sessionWith = (...permissions: Permission[]) => Session.fromJsObject({ user: null, permissions, memberships: [] })

const eitherLedgerPermission = Require.anyOf(Require.permission('LEDGER_USE'), Require.permission('LEDGER_ADMIN'))
const cabinAdmin = Require.permission('CABIN_ADMIN')

/**
 * A chain is AND-groups OR'd together, and chaining extends the last group only. These pin down
 * the difference between chaining onto a chain of several groups and combining it from `Require`.
 */
describe('Require with several groups', () => {
    test('Require.allOf requires the extra builder of every group', () => {
        const authorizer = Require.allOf(eitherLedgerPermission, cabinAdmin)

        expect(authorizer.auth(sessionWith('LEDGER_USE')).authorized).toBe(false)
        expect(authorizer.auth(sessionWith('LEDGER_ADMIN')).authorized).toBe(false)
        expect(authorizer.auth(sessionWith('CABIN_ADMIN')).authorized).toBe(false)
        expect(authorizer.auth(sessionWith('LEDGER_USE', 'CABIN_ADMIN')).authorized).toBe(true)
        expect(authorizer.auth(sessionWith('LEDGER_ADMIN', 'CABIN_ADMIN')).authorized).toBe(true)
    })

    test('chaining allOf extends the last group only', () => {
        const authorizer = eitherLedgerPermission.allOf(cabinAdmin)

        expect(authorizer.auth(sessionWith('LEDGER_USE')).authorized).toBe(true)
        expect(authorizer.auth(sessionWith('LEDGER_ADMIN')).authorized).toBe(false)
        expect(authorizer.auth(sessionWith('LEDGER_ADMIN', 'CABIN_ADMIN')).authorized).toBe(true)
    })

    test('chaining a condition extends the last group only', () => {
        const authorizer = eitherLedgerPermission.permission('CABIN_ADMIN')

        expect(authorizer.auth(sessionWith('LEDGER_USE')).authorized).toBe(true)
        expect(authorizer.auth(sessionWith('LEDGER_ADMIN')).authorized).toBe(false)
    })

    test('or() followed by allOf ORs in a whole builder', () => {
        const authorizer = cabinAdmin.or().allOf(eitherLedgerPermission)

        expect(authorizer.auth(sessionWith('CABIN_ADMIN')).authorized).toBe(true)
        expect(authorizer.auth(sessionWith('LEDGER_USE')).authorized).toBe(true)
        expect(authorizer.auth(sessionWith('LEDGER_ADMIN')).authorized).toBe(true)
        expect(authorizer.auth(sessionWith()).authorized).toBe(false)
    })
})

describe('The message of a refusal', () => {
    const permissionMessage = (permission: Permission) => `Du trenger tillatelse '${permission}' for å få tilgang`

    test('a sentence several groups give is said once', () => {
        const authorizer = Require.allOf(Require.user(), eitherLedgerPermission)

        expect(authorizer.auth(sessionWith()).getErrorMessage).toEqual(writtenAs('Du må være innlogget for å få tilgang'))
    })

    test('different sentences are all said, in the order of their groups, each at its first place', () => {
        const authorizer = eitherLedgerPermission.or().permission('LEDGER_USE').or().allOf(cabinAdmin)

        expect(authorizer.auth(sessionWith()).getErrorMessage).toEqual(writtenAs([
            permissionMessage('LEDGER_USE'),
            permissionMessage('LEDGER_ADMIN'),
            permissionMessage('CABIN_ADMIN'),
        ].join(' eller ')))
    })

    test('a group that fails with no message adds nothing', () => {
        const authorizer = Require.custom(() => ({ success: false })).or().allOf(cabinAdmin)

        expect(authorizer.auth(sessionWith()).getErrorMessage).toEqual(writtenAs(permissionMessage('CABIN_ADMIN')))
    })
})
