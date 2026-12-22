import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { defineNavDef } from '@/lib/navDef/navDef'
import { appHref, externalHref } from '@/lib/sites/href'
import { defineContract } from '@/services/serviceContract'
import { describe, expect, test } from '@jest/globals'
import { faStar } from '@fortawesome/free-solid-svg-icons'

const contract = defineContract('navDefTest', {
    open: { authorizer: Require.nothing() },
    signedIn: { authorizer: Require.user() },
    first: { authorizer: Require.permission('COMMITTEE_USE') },
    second: { authorizer: Require.permission('USERS_USE') },
})

const navDef = defineNavDef([
    { key: 'page', name: 'Side', href: appHref('/side'), icon: faStar },
    { key: 'external', name: 'Ute', href: externalHref('https://example.com/'), icon: faStar },
    {
        key: 'both',
        name: 'Begge',
        href: appHref('/begge'),
        icon: faStar,
        needsCapabilities: () => [{ allOf: [{ capability: contract.open }, { capability: contract.signedIn }] }],
    },
    {
        key: 'firstAndSecond',
        name: 'Første og andre',
        href: appHref('/forste-og-andre'),
        icon: faStar,
        needsCapabilities: () => [{ allOf: [{ capability: contract.first }, { capability: contract.second }] }],
    },
    {
        key: 'open',
        name: 'Åpen',
        href: appHref('/apen'),
        icon: faStar,
        needsCapabilities: () => [{ allOf: [{ capability: contract.open }] }],
    },
])

describe('a nav item', () => {
    const visitor = Session.empty()

    test('of the app with no authorizer is nobody\'s, and one outside it is everyone\'s', async () => {
        const shown = await navDef.visible(visitor)
        expect(shown.map(link => link.key)).not.toContain('page')
        expect(shown.map(link => link.key)).toContain('external')
        await expect(navDef.authorize('page', visitor)).rejects.toThrow()
    })

    test('with an "all of" is shown only when every authorizer in it passes', async () => {
        const shown = await navDef.visible(visitor)
        expect(shown.map(link => link.key)).not.toContain('both')
        expect(shown.map(link => link.key)).toContain('open')
        await expect(navDef.authorize('both', visitor)).rejects.toThrow()
        await expect(navDef.authorize('open', visitor)).resolves.toBeUndefined()
    })

    test.each([
        { holding: 'neither', permissions: [], shown: false },
        { holding: 'the first alone', permissions: ['COMMITTEE_USE'], shown: false },
        { holding: 'the second alone', permissions: ['USERS_USE'], shown: false },
        { holding: 'both', permissions: ['COMMITTEE_USE', 'USERS_USE'], shown: true },
    ] as const)('with an "all of" of two authorizers, to a session holding $holding, is shown: $shown', async ({
        permissions,
        shown,
    }) => {
        const session = Session.fromJsObject({ user: null, permissions: [...permissions], memberships: [] })

        expect((await navDef.visible(session)).some(link => link.key === 'firstAndSecond')).toBe(shown)
        expect(await navDef.authorize('firstAndSecond', session).then(() => true, () => false)).toBe(shown)
    })
})
