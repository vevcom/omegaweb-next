import { authOptions } from '@/auth/nextAuth/authOptions'
import { sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { PrismaClient } from '@/prisma-generated-pn-client'
import { prisma } from '@/prisma-pn-client-instance'
import { tableWatch } from '@/prisma/tableWatch/watch'
import { declaredStatuses } from '@/services/status/declarations'
import { afterAll, afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { entryTypes, statusListSchema } from '@vevcom/status'
import { PrismaPg } from '@prisma/adapter-pg'
import { randomUUID } from 'node:crypto'
import type { Prisma } from '@/prisma-generated-pn-types'
import type * as entryRoute from '@/app/api/status/[name]/route'
import type * as listRoute from '@/app/api/status/route'
import type { z } from 'zod'

const KEY = 'the-emergency-key-of-the-installation'
const SESSION_COOKIE = '__Secure-next-auth.session-token'
const originalKey = process.env.STATUS_KEY
// At a port that nothing listens to.
const prismaOfNothingAt = (host: string) => new PrismaClient({
    adapter: new PrismaPg({ connectionString: `postgresql://nobody:hidden@${host}:1/nothing` }),
}).$extends(tableWatch)
const mockSession: { cookie: string | null, timesRead: number } = { cookie: null, timesRead: 0 }

// Next fills the cookies of a request only for one it serves itself.
jest.mock('next/headers', () => ({
    headers: () => Promise.resolve(new Headers({ host: 'omega.ntnu.no', 'x-forwarded-proto': 'https' })),
    cookies: () => Promise.resolve({
        getAll: () => {
            mockSession.timesRead++
            return mockSession.cookie === null ? [] : [{ name: SESSION_COOKIE, value: mockSession.cookie }]
        },
    }),
}))

// What is kept of the answers, and the key, are of the modules, so each test loads its own.
beforeEach(() => {
    jest.resetModules()
})

afterEach(() => {
    mockSession.cookie = null
    mockSession.timesRead = 0
})

afterAll(() => {
    Reflect.set(globalThis, 'prisma', prisma)
    if (originalKey === undefined) Reflect.deleteProperty(process.env, 'STATUS_KEY')
    else process.env.STATUS_KEY = originalKey
})

type Installation = { key: string, databaseIsUp?: boolean, databaseHost?: string }

async function loadRoutes({ key, databaseIsUp = false, databaseHost = '127.0.0.1' }: Installation) {
    process.env.STATUS_KEY = key
    // The modules that are loaded take the client that is there, see src/prisma/client.ts.
    Reflect.set(globalThis, 'prisma', databaseIsUp ? prisma : prismaOfNothingAt(databaseHost))
    const list: typeof listRoute = await import('@/app/api/status/route')
    const entry: typeof entryRoute = await import('@/app/api/status/[name]/route')
    const requestWith = (authorization: string | null) => (
        new Request('http://omega.test/api/status', authorization === null ? {} : { headers: { authorization } })
    )
    return {
        list: (authorization: string | null) => list.GET(requestWith(authorization)),
        read: (name: string, authorization: string | null) => (
            entry.GET(requestWith(authorization), { params: Promise.resolve({ name }) })
        ),
    }
}

const namesOf = async (response: Response) => (
    statusListSchema.parse(await response.json()).entries.map(({ name }) => name)
)

const { check, info, numbers, lines } = entryTypes
/** The form of each type, which here refuses a field it does not have. */
const strictForms = new Map<string, z.ZodTypeAny>(Object.entries({
    check: check.strict(), info: info.strict(), numbers: numbers.innerType().strict(), lines: lines.strict(),
}))

describe('the status, asked with its key while the database is down', () => {
    test('lists every entry, and each answers in the form of its type', async () => {
        const { list, read } = await loadRoutes({ key: KEY })
        const { entries } = statusListSchema.parse(await (await list(`Bearer ${KEY}`)).json())

        expect(entries.map(({ name }) => name)).toEqual(declaredStatuses.map(({ name }) => name))
        for (const { name, type } of entries) {
            const response = await read(name, `Bearer ${KEY}`)
            expect(response.status).toBe(200)
            expect(response.headers.get('cache-control')).toBe('no-store')
            const form = strictForms.get(type)
            expect(form?.safeParse(await response.json()).success).toBe(true)
        }
    })

    // `localhost` may have two addresses, and Prisma then tells of it in another way.
    test.each(['127.0.0.1', 'localhost'])('says why something is down, at %s, and not where it is', async databaseHost => {
        const { read } = await loadRoutes({ key: KEY, databaseHost })
        const message = expect.stringMatching(/^The database did not answer: (DatabaseNotReachable|ECONNREFUSED)$/)
        const down = { state: 'down', message }

        expect(await (await read('database', `Bearer ${KEY}`)).json()).toMatchObject({ state: 'down', parts: [down, down] })
        expect(await (await read('workers', `Bearer ${KEY}`)).json()).toMatchObject({ state: 'down', parts: [down] })
    })

    test.each([
        ['a wrong key', KEY, 'Bearer another-key'],
        ['any key where none is set', '', `Bearer ${KEY}`],
        ['a header with an empty key', KEY, 'Bearer '],
        ['a key that is not given as a bearer token', KEY, KEY],
    ])('refuses %s, also for what is open', async (_, key, authorization) => {
        const { list, read } = await loadRoutes({ key })

        const refused = await list(authorization)
        expect(refused.status).toBe(401)
        expect(refused.headers.get('cache-control')).toBe('no-store')
        for (const name of ['database', 'version']) {
            const refusedEntry = await read(name, authorization)
            expect(refusedEntry.status).toBe(401)
            expect(refusedEntry.headers.get('cache-control')).toBe('no-store')
        }
    })
})

describe('the status, asked with a key beside the session of an administrator', () => {
    test.each([
        ['the key', `Bearer ${KEY}`, 200],
        ['a wrong key', 'Bearer another-key', 401],
        ['an empty key', '', 401],
    ])('goes by %s alone, and does not read the session', async (_, authorization, status) => {
        mockSession.cookie = await cookieOfUserIn({ permissions: { create: { permission: 'STATUS_ADMIN' } } })
        const { list, read } = await loadRoutes({ key: KEY, databaseIsUp: true })

        expect((await list(authorization)).status).toBe(status)
        expect((await read('chat', authorization)).status).toBe(status)
        expect((await read('version', authorization)).status).toBe(status)
        expect(mockSession.timesRead).toBe(0)

        await list(null)
        expect(mockSession.timesRead).toBeGreaterThan(0)
    })
})

describe('the status, asked without a key', () => {
    test('is every entry to an administrator, and the open ones to them too while the database is down', async () => {
        mockSession.cookie = await cookieOfUserIn({ permissions: { create: { permission: 'STATUS_ADMIN' } } })
        const up = await loadRoutes({ key: KEY, databaseIsUp: true })
        expect(await namesOf(await up.list(null))).toEqual(declaredStatuses.map(({ name }) => name))

        jest.resetModules()
        const down = await loadRoutes({ key: KEY })
        expect(await namesOf(await down.list(null))).toEqual(['version'])
        expect((await down.read('version', null)).status).toBe(200)
        expect((await down.read('database', null)).status).toBe(401)
    })

    test('is every entry to a user of a group with the role', async () => {
        const role = { special: 'STATUS_READ_DETAILS', name: 'STATUS_READ_DETAILS', description: 'x' } as const
        mockSession.cookie = await cookieOfUserIn({ oidcRoles: { create: { role: { create: role } } } })
        const { list, read } = await loadRoutes({ key: KEY, databaseIsUp: true })

        expect(await namesOf(await list(null))).toEqual(declaredStatuses.map(({ name }) => name))
        expect((await read('database', null)).status).toBe(200)
    })

    test.each([
        ['no session', null],
        ['a session that is not one', 'not-a-token'],
    ])('is the open entries to a visitor with %s, also while the database is down', async (_, cookie) => {
        mockSession.cookie = cookie
        const { list, read } = await loadRoutes({ key: KEY })
        const response = await list(null)

        expect(response.headers.get('cache-control')).toBe('no-store')
        expect(await namesOf(response)).toEqual(['version'])
        expect((await read('version', null)).status).toBe(200)
        expect((await read('database', null)).status).toBe(401)
    })
})

describe('the groups of the role', () => {
    test.each([
        ['the key', `Bearer ${KEY}`, 200],
        ['a wrong key', 'Bearer another-key', 401],
        ['no key and no session', null, 401],
    ])('are not read for whoever gives %s', async (_, authorization, status) => {
        const { read } = await loadRoutes({ key: KEY, databaseIsUp: true })
        const groupsRead = jest.spyOn(prisma.oidcRoleGroup, 'findMany')

        expect((await read('chat', authorization)).status).toBe(status)
        expect(groupsRead).not.toHaveBeenCalled()
        groupsRead.mockRestore()
    })
})

/** The cookie of a new user who is an active member of a new group. */
async function cookieOfUserIn(group: Pick<Prisma.GroupCreateInput, 'permissions' | 'oidcRoles'>) {
    const username = `test-status-${randomUUID()}`
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    const { id } = await prisma.user.create({
        data: {
            username,
            email: `${username}@example.com`,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            credentials: { create: { passwordHash: 'x' } },
        },
    })
    await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            omegaOrder: { connect: { order } },
            memberships: { create: { userId: id, admin: false, active: true, order } },
            ...group,
        },
    })
    const encode = authOptions.jwt?.encode
    if (!encode) throw new Error('authOptions has no jwt encoder')
    return encode({ token: await sessionTokenOf(id, 'credentials'), secret: process.env.NEXTAUTH_SECRET ?? '' })
}
