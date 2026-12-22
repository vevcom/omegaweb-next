import { runCapabilities, runCapability } from '@/auth/authorizer/capabilities'
import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { defineContract } from '@/services/serviceContract'
import { describe, expect, test } from '@jest/globals'

const contract = defineContract('runCapabilityTest', {
    readAll: { authorizer: Require.permission('OMEGAQUOTES_USE') },
    readSigned: { authorizer: Require.user() },
    read: {
        authorizer: Require.custom<{ open: boolean }>(({ open }) => (open ? { success: true } : { success: false })),
    },
})

describe('one capability decided alone gives the verdict it gives under a key', () => {
    test.each([
        ['a visitor', Session.empty(), false],
        ['a session with the permission', Session.fromDefaultPermissions(['OMEGAQUOTES_USE']), true],
    ])('with no authorizer data, for %s', (_, session, authorized) => {
        const alone = runCapability(session, { capability: contract.readAll })

        expect(alone.toJsObject()).toEqual(runCapabilities(session, {
            key: { capability: contract.readAll },
        }).key.toJsObject())
        expect(alone.authorized).toBe(authorized)
    })

    test('with the status a visitor is refused with', () => {
        const alone = runCapability(Session.empty(), { capability: contract.readSigned })

        expect(alone.toJsObject()).toEqual(runCapabilities(Session.empty(), {
            key: { capability: contract.readSigned },
        }).key.toJsObject())
        expect(alone.status).toBe('UNAUTHENTICATED')
    })

    test.each([
        ['data that passes', { open: true }, true],
        ['data that does not', { open: false }, false],
        ['data that is not there', null, false],
    ])('with %s', (_, authorizerData, authorized) => {
        const alone = runCapability(Session.empty(), { capability: contract.read, authorizerData })

        expect(alone.toJsObject()).toEqual(runCapabilities(Session.empty(), {
            key: { capability: contract.read, authorizerData },
        }).key.toJsObject())
        expect(alone.authorized).toBe(authorized)
    })
})
