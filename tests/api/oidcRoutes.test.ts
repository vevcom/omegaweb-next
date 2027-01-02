import { GET as discovery } from '@/app/.well-known/openid-configuration/route'
import { GET as authorize } from '@/app/api/oidc/authorize/route'
import { GET as endSession } from '@/app/api/oidc/end-session/route'
import { GET as keySet } from '@/app/api/oidc/jwks/route'
import { POST as token } from '@/app/api/oidc/token/route'
import { GET as userinfo } from '@/app/api/oidc/userinfo/route'
import { discoveryDocument } from '@/services/auth/oidc/discovery'
import { jwks } from '@/services/auth/oidc/tokens'
import { describe, expect, test } from '@jest/globals'
import { NextRequest } from 'next/server'

type Route = (request: Request) => Promise<Response>

// The domain that signs users in, see tests/testDomains.ts.
const AUTH_DOMAIN = 'omega.ntnu.no'

describe('the routes of the OIDC provider', () => {
    test.each<[string, Route, string]>([
        ['discovery', discovery, 'GET'],
        ['authorize', authorize, 'GET'],
        ['token', token, 'POST'],
        ['userinfo', userinfo, 'GET'],
        ['end-session', endSession, 'GET'],
        ['jwks', keySet, 'GET'],
    ])('%s is found on the auth domain alone', async (_, route, method) => {
        expect((await ask(route, { host: 'contactor.no' }, method)).status).toBe(404)
        expect((await ask(route, {}, method)).status).not.toBe(404)
    })

    describe.each<[string, Route, () => unknown]>([
        ['discovery', discovery, discoveryDocument],
        ['jwks', keySet, jwks],
    ])('%s', (_name, route, document) => {
        test('is given to whoever sends no API key', async () => {
            const response = await ask(route, {})
            expect(response.status).toBe(200)
            expect(await response.json()).toEqual(document())
        })

        test.each([
            ['that is not one', 'Bearer something', 400, 'BAD PARAMETERS'],
            ['that is unknown', 'id=2147483647&key=unknown', 401, 'INVALID API KEY'],
        ])('is refused to an API key %s', async (_, authorization, status, errorCode) => {
            const response = await ask(route, { authorization })
            expect(response.status).toBe(status)
            expect(await response.json()).toMatchObject({ errorCode })
        })
    })
})

function ask(route: Route, headers: Record<string, string>, method = 'GET') {
    return route(new NextRequest('https://localhost:3000/api/oidc', { method, headers: { host: AUTH_DOMAIN, ...headers } }))
}
