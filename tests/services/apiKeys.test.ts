import { Session } from '@/auth/session/Session'
import { ServerSession } from '@/auth/session/ServerSession'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { apiKeyOperations } from '@/services/apiKeys/operations'
import { decodeApiKey, encodeApiKey } from '@/services/apiKeys/apiKeyEncoder'
import logger from '@/lib/logger'
import { afterEach, describe, expect, jest, test } from '@jest/globals'

afterEach(async () => {
    jest.restoreAllMocks()
    await prisma.apiKey.deleteMany()
})

describe('api keys', () => {
    test('create, read and update api key with authorized user', async () => {
        const session = Session.fromJsObject({
            memberships: [],
            permissions: ['APIKEY_ADMIN'],
            user: null,
        })

        const createdApiKey = await apiKeyOperations.create({
            data: {
                name: 'Min api nøkkel',
            },
            session,
        })
        expect(createdApiKey).toMatchObject({
            name: 'Min api nøkkel',
            active: true,
            permissions: [],
        })

        const readApiKeyResult = await apiKeyOperations.read({
            params: createdApiKey,
            session,
        })
        expect(readApiKeyResult).toMatchObject({
            name: 'Min api nøkkel',
            active: true,
            permissions: [],
        })

        await apiKeyOperations.update({
            params: createdApiKey,
            data: {
                permissions: ['APIKEY_ADMIN'],
            },
            session,
        })
        const updatedApiKey = await prisma.apiKey.findUnique({
            where: { id: createdApiKey.id },
        })
        expect(updatedApiKey).toMatchObject({
            name: 'Min api nøkkel',
            active: true,
            permissions: ['APIKEY_ADMIN'],
        })
    })

    test('an expiry date is cleared by none, and kept when it is left out', async () => {
        const session = Session.fromJsObject({ memberships: [], permissions: ['APIKEY_ADMIN'], user: null })
        const { id } = await apiKeyOperations.create({ data: { name: 'Nøkkel som utløper' }, session })
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000)

        await apiKeyOperations.update({ params: { id }, data: { expiresAt }, session })
        await apiKeyOperations.update({ params: { id }, data: { active: true }, session })
        expect(await apiKeyOperations.read({ params: { id }, session })).toMatchObject({ expiresAt })

        await apiKeyOperations.update({ params: { id }, data: { expiresAt: null }, session })
        expect(await apiKeyOperations.read({ params: { id }, session })).toMatchObject({ expiresAt: null, active: true })
    })

    // TODO: Tests for authorized and unauthenticated users are quite similar,
    // so there should probably be a system in place to run the same test
    // with different session objects.
    test('create, read and update api key with unauthenticated user', async () => {
        const createdApiKeyPromise = apiKeyOperations.create({
            data: {
                name: 'Min api nøkkel',
            },
            session: Session.empty(),
        })
        await expect(createdApiKeyPromise).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect(await prisma.apiKey.count()).toEqual(0)

        const readApiKeyPromise = apiKeyOperations.read({
            params: {
                id: 1,
            },
            session: Session.empty(),
        })
        await expect(readApiKeyPromise).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        const updateApiKeyPromise = apiKeyOperations.update({
            params: {
                id: 1,
            },
            data: {
                permissions: ['APIKEY_ADMIN'],
            },
            session: Session.empty(),
        })
        await expect(updateApiKeyPromise).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
    })
})

describe('api key sessions', () => {
    const invalidKey = { errorCode: 'INVALID API KEY', errors: [{ message: 'API-nøkkelen er ugyldig' }] }
    const inactiveKey = { errorCode: 'INVALID API KEY', errors: [{ message: 'API-nøkkelen er utløpt eller deaktivert' }] }

    async function createApiKey() {
        const createdApiKey = await apiKeyOperations.create.internalCall({
            data: { name: 'Sesjonsnøkkel' },
        })
        return { encodedKey: createdApiKey.key, ...decodeApiKey(createdApiKey.key) }
    }

    test('a valid key gives a session with its permissions', async () => {
        const apiKey = await createApiKey()
        await prisma.apiKey.update({ where: { id: apiKey.id }, data: { permissions: ['USERS_USE'] } })

        const session = await ServerSession.fromApiKey(apiKey.encodedKey)

        expect(session.apiKeyId).toBe(apiKey.id)
        expect(session.permissions).toContain('USERS_USE')
    })

    test('an unknown key and a wrong secret give the same error', async () => {
        const apiKey = await createApiKey()

        await expect(ServerSession.fromApiKey(encodeApiKey({ id: apiKey.id + 1000, key: apiKey.key })))
            .rejects.toMatchObject(invalidKey)
        await expect(ServerSession.fromApiKey(encodeApiKey({ id: apiKey.id, key: 'wrong' })))
            .rejects.toMatchObject(invalidKey)
    })

    test('a key that does not exist is refused, and no error is logged', async () => {
        // The tests log none of the errors of the database.
        jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: 'production' })
        const logged = jest.spyOn(logger, 'error').mockImplementation(() => logger)

        await expect(ServerSession.fromApiKey(encodeApiKey({ id: 2147483647, key: 'unknown' })))
            .rejects.toMatchObject(invalidKey)
        expect(logged).not.toHaveBeenCalled()
    })

    test.each(['0', '-1', '12abc', '2147483648', '99999999999999999999'])('the id %s is that of no key', async id => {
        await expect(ServerSession.fromApiKey(`id=${id}&key=wrong`))
            .rejects.toMatchObject({ errorCode: 'BAD PARAMETERS', errors: [{ message: 'Ugyldig nøkkel' }] })
    })

    test('an inactive key only reveals its state to a caller holding the secret', async () => {
        const apiKey = await createApiKey()
        await prisma.apiKey.update({ where: { id: apiKey.id }, data: { active: false } })

        await expect(ServerSession.fromApiKey(encodeApiKey({ id: apiKey.id, key: 'wrong' })))
            .rejects.toMatchObject(invalidKey)
        await expect(ServerSession.fromApiKey(apiKey.encodedKey)).rejects.toMatchObject(inactiveKey)
    })

    test('an expired key only reveals its state to a caller holding the secret', async () => {
        const apiKey = await createApiKey()
        await prisma.apiKey.update({ where: { id: apiKey.id }, data: { expiresAt: new Date(Date.now() - 1000) } })

        await expect(ServerSession.fromApiKey(encodeApiKey({ id: apiKey.id, key: 'wrong' })))
            .rejects.toMatchObject(invalidKey)
        await expect(ServerSession.fromApiKey(apiKey.encodedKey)).rejects.toMatchObject(inactiveKey)
    })
})
