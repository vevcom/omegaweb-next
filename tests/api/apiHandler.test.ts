import { apiHandler } from '@/api/apiHandler'
import { Require } from '@/auth/authorizer/Require'
import { apiKeyOperations } from '@/services/apiKeys/operations'
import { defineOperation } from '@/services/serviceOperation'
import { defineContract } from '@/services/serviceContract'
import { describe, expect, test } from '@jest/globals'
import { NextRequest } from 'next/server'
import { z } from 'zod'

const thingContract = defineContract('apiHandlerTest', {
    update: {
        params: z.object({ id: z.string().regex(/^\d+$/) }),
        data: z.object({ name: z.string().min(2) }),
        authorizer: Require.nothing(),
    },
    readAsAdmin: {
        authorizer: Require.permission('USERS_ADMIN'),
    },
    readForAll: {
        authorizer: Require.nothing(),
    },
})

const readAsAdmin = defineOperation(thingContract.readAsAdmin, { read: true, operation: () => 'for admins' })
const readForAll = defineOperation(thingContract.readForAll, { read: true, operation: () => 'for all' })

const update = defineOperation(thingContract.update, {
    read: false,
    operation: ({ params, data }) => ({ id: params.id, name: data.name }),
})

const handler = apiHandler.ownToken({
    serviceOperation: update,
    query: query => ({ id: query.get('id') ?? '' }),
})

const put = (id: string, body: unknown) => handler(new Request(`https://omega.ntnu.no/api/v1/things?id=${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
}))

describe('the api handler', () => {
    test('answers with the operation\'s result', async () => {
        const response = await put('3', { name: 'Kari' })
        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({ id: '3', name: 'Kari' })
    })

    test('a bad param is BAD PARAMETERS and a bad field of the body BAD DATA, each with its issues', async () => {
        const badParam = await put('x', { name: 'Kari' })
        expect(badParam.status).toBe(400)
        expect(await badParam.json()).toMatchObject({ errorCode: 'BAD PARAMETERS', errors: [{ path: ['id'] }] })

        const badData = await put('3', { name: 'K' })
        expect(badData.status).toBe(400)
        expect(await badData.json()).toMatchObject({ errorCode: 'BAD DATA', errors: [{ path: ['name'] }] })
    })

    test('the operation runs as the session of the handler the route takes', async () => {
        const { id, key } = await apiKeyOperations.create.internalCall({ data: { name: 'apiHandlerTest' } })
        await apiKeyOperations.update.internalCall({ params: { id }, data: { permissions: ['USERS_ADMIN'] } })
        const request = () => new Request('https://omega.ntnu.no/api/v1/things', { headers: { authorization: key } })

        expect((await apiHandler.apiKey({ serviceOperation: readAsAdmin })(request())).status).toBe(200)
        expect((await apiHandler.ownToken({ serviceOperation: readAsAdmin })(request())).status).toBe(401)
    })

    // Omega's domain signs users in, see tests/testDomains.ts.
    test('a route served on the auth domain is not found on another, before its API key is read', async () => {
        const route = apiHandler.apiKey({ serviceOperation: readForAll, servedOn: 'auth-domain' })
        const askOn = (host: string, headers = {}) => (
            route(new NextRequest(`https://${host}/api/things`, { headers: { host, ...headers } }))
        )

        const elsewhere = await askOn('contactor.no', { authorization: 'no key' })
        expect(elsewhere.status).toBe(404)
        expect(elsewhere.headers.get('content-type')).toBe('text/plain')
        expect(await elsewhere.text()).toBe('Not found')

        expect((await askOn('omega.ntnu.no', { authorization: 'no key' })).status).toBe(400)
        expect((await askOn('omega.ntnu.no')).status).toBe(200)
    })
})
