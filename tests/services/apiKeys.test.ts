import { Session } from '@/auth/session/Session'
import { ServerSession } from '@/auth/session/ServerSession'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { apiKeyOperations } from '@/services/apiKeys/operations'
import { decodeApiKey, encodeApiKey } from '@/services/apiKeys/apiKeyEncoder'
import { expectNotFound } from 'tests/expectNotFound'
import { afterEach, describe, expect, test } from '@jest/globals'

afterEach(async () => {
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

describe('the list of api keys', () => {
    test('has the active first, each by name, and deactivates one that has expired', async () => {
        const create = (name: string, rest: { active: boolean, expiresAt?: Date }) => prisma.apiKey.create({
            data: { name, keyHashEncrypted: name, ...rest },
        })
        await create('a inaktiv', { active: false })
        await create('d aktiv', { active: true })
        await create('b inaktiv', { active: false })
        await create('c aktiv', { active: true })
        const listed = async () => (await apiKeyOperations.readMany.internalCall({}))
            .map(({ name, active }) => ({ name, active }))

        expect(await listed()).toEqual([
            { name: 'c aktiv', active: true },
            { name: 'd aktiv', active: true },
            { name: 'a inaktiv', active: false },
            { name: 'b inaktiv', active: false },
        ])

        await prisma.apiKey.update({ where: { name: 'c aktiv' }, data: { expiresAt: new Date(0) } })
        expect((await listed()).find(({ name }) => name === 'c aktiv')).toEqual({ name: 'c aktiv', active: false })
        expect((await listed()).map(({ name }) => name)).toEqual(['d aktiv', 'a inaktiv', 'b inaktiv', 'c aktiv'])
    })
})

describe('deleting an api key', () => {
    test('is refused while the key is active', async () => {
        const { id } = await apiKeyOperations.create.internalCall({ data: { name: 'Min api nøkkel' } })
        const params = { id }

        await expect(apiKeyOperations.destroy.internalCall({ params }))
            .rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
        await apiKeyOperations.update.internalCall({ params, data: { active: false } })
        await apiKeyOperations.destroy.internalCall({ params })

        expect(await prisma.apiKey.count()).toBe(0)
    })
})

test('an api key that does not exist is neither changed nor deleted', async () => {
    const params = { id: -1 }

    await expectNotFound(
        () => apiKeyOperations.update.internalCall({ params, data: { active: false } }),
        () => apiKeyOperations.destroy.internalCall({ params }),
    )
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
