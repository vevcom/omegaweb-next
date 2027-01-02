import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals'

const original = process.env.STATUS_PAGE_URL

beforeEach(() => {
    jest.resetModules()
    process.env.STATUS_PAGE_URL = 'status.localhost:443'
})

afterAll(() => {
    if (original === undefined) Reflect.deleteProperty(process.env, 'STATUS_PAGE_URL')
    else process.env.STATUS_PAGE_URL = original
})

describe('a mistyped address of the status page', () => {
    test.each([
        ['the workers', () => [
            import('@/workers/definitions'), import('@/services/status/constants'), import('@/services/status/operations'),
        ]],
        ['the status', () => [import('@/app/api/status/route'), import('@/app/api/status/[name]/route')]],
        ['the services the layout of the site loads', () => [import('@/services/auth/oidc/services/operations')]],
    ])('does not stop %s from loading', async (_, load) => {
        await expect(Promise.all(load())).resolves.toBeDefined()
    })

    test('is refused by the provider, which names the setting', async () => {
        const { oidcClientOf } = await import('@/services/auth/oidc/clients')
        await expect(oidcClientOf('omega.ntnu.no')).rejects.toThrow('STATUS_PAGE_URL is not a url')
        await expect(oidcClientOf('status.localhost')).rejects.toThrow('STATUS_PAGE_URL is not a url')
        // Asked before the status page.
        await expect(oidcClientOf('mail.omegaweb.localhost')).resolves.toMatchObject({ id: 'mail.omegaweb.localhost' })

        const { oidcServiceOperations } = await import('@/services/auth/oidc/services/operations')
        const { Session } = await import('@/auth/session/Session')
        const admin = Session.fromJsObject({ user: null, permissions: ['OIDC_ADMIN'], memberships: [] })
        await expect(oidcServiceOperations.readSpecial({ session: admin }))
            .rejects.toMatchObject({ errorCode: 'UNKNOWN ERROR' })
    })
})
