import { declaredStatuses } from '@/services/status/declarations'
import { statusOperations } from '@/services/status/operations'
import { databaseStatus, workersStatus } from '@/services/status/status'
import { statusOidcRoleOperations } from '@/services/status/oidcRoles/operations'
import { userOperations } from '@/services/users/operations'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import { readdirSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import type { AnySession } from '@/auth/session/Session'

afterEach(() => {
    jest.useRealTimers()
})

describe('the declarations', () => {
    test('are every one that a status.ts under the services exports, each with a name of its own', async () => {
        const exported = await exportedStatuses()

        expect(new Set(exported)).toEqual(new Set(declaredStatuses))
        expect(exported).toHaveLength(declaredStatuses.length)
        expect(new Set(declaredStatuses.map(({ name }) => name)).size).toBe(declaredStatuses.length)
    })
})

describe('the status of the database', () => {
    test('is degraded while it lacks a migration of the code, and names it', async () => {
        // The database of a test is made from the schema, so it has no table of migrations.
        await prisma.$executeRaw`
            CREATE TABLE _prisma_migrations (migration_name TEXT, finished_at TIMESTAMP, rolled_back_at TIMESTAMP)
        `
        const migrations = readdirSync('src/prisma/migrations', { withFileTypes: true })
            .filter(entry => entry.isDirectory()).map(entry => entry.name)
        const [missing, ...applied] = migrations
        await prisma.$executeRaw`
            INSERT INTO _prisma_migrations SELECT unnest(${applied}::text[]), now(), NULL
        `
        await prisma.$executeRaw`INSERT INTO _prisma_migrations VALUES (${missing}, NULL, now()), ('later', now(), NULL)`

        expect(await databaseStatus.read()).toMatchObject({
            state: 'degraded',
            parts: [{ state: 'ok' }, { state: 'degraded', message: `Not applied: ${missing}` }],
        })
    })
})

describe('the status of the workers', () => {
    test('is ok after a heartbeat, and down once it is old', async () => {
        jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'performance'] })
        await statusOperations.internal.recordWorkerHeartbeat.internalCall({})
        await statusOperations.internal.recordWorkerHeartbeat.internalCall({})
        expect(await workersStatus.read()).toMatchObject({ state: 'ok' })

        jest.advanceTimersByTime(3 * 60 * 1000)
        expect(await workersStatus.read()).toMatchObject({ state: 'down' })
    })
})

// Last, since the answers of the declared entries are kept for a while.
describe('who may ask', () => {
    const { readDetails, writeNotices } = statusOidcRoleOperations
    const administrator = Session.fromDefaultPermissions(['STATUS_ADMIN'])
    const visitor = Session.empty()

    test('a visitor is listed the open entries, and an administrator every one', async () => {
        const params = { key: null, hasUser: false }

        expect(await statusOperations.list({ params, session: visitor })).toEqual({
            entries: [{ name: 'version', title: 'Versjon', type: 'info', access: 'open' }],
        })
        expect((await statusOperations.list({ params, session: administrator })).entries.map(({ name }) => name))
            .toEqual(declaredStatuses.map(({ name }) => name))
    })

    test('a visitor reads an open entry alone, and is not told which others there are', async () => {
        expect(await readAs(visitor, 'version')).toEqual({ facts: { version: null } })
        await expect(readAs(visitor, 'chat')).rejects.toThrow('UNAUTHENTICATED')
        await expect(readAs(visitor, 'nothing')).rejects.toThrow('UNAUTHENTICATED')
        expect(await readAs(administrator, 'chat')).toMatchObject({ state: 'unused' })
        await expect(readAs(administrator, 'nothing')).rejects.toThrow('NOT FOUND')
    })

    test('an active member of a group with the role reads every entry, and not one with another role', async () => {
        const [{ id: groupId }, { id: other }] = await prisma.group.findMany({ take: 2, orderBy: { id: 'asc' } })
        for (const [role, id] of [[readDetails, groupId], [writeNotices, other]] as const) {
            const { id: roleId } = await role.read({ session: administrator })
            await role.groups.connectGroup({ params: { roleId }, data: { groupId: id }, session: administrator })
        }

        expect(await readAs(await memberOf(groupId, true), 'chat')).toMatchObject({ state: 'unused' })
        for (const session of [await memberOf(groupId, false), await memberOf(other, true)]) {
            await expect(readAs(session, 'chat')).rejects.toThrow('UNAUTHORIZED')
            expect(await readAs(session, 'version')).toEqual({ facts: { version: null } })
        }
    })

    test('a visitor said to be a user is still a visitor', async () => {
        const params = { key: null, hasUser: true }

        await expect(statusOperations.read({ params: { ...params, name: 'chat' }, session: visitor }))
            .rejects.toThrow('UNAUTHENTICATED')
        expect((await statusOperations.list({ params, session: visitor })).entries).toHaveLength(1)
    })

    test('whoever gives a key has no groups read for them, also where they are a user', async () => {
        const groupsRead = jest.spyOn(prisma.oidcRoleGroup, 'findMany')
        const call = { params: { key: 'x', hasUser: true }, session: Session.empty() }
        await expect(statusOperations.list(call)).rejects.toThrow('UNAUTHENTICATED')
        await expect(statusOperations.read({ ...call, params: { ...call.params, name: 'chat' } }))
            .rejects.toThrow('UNAUTHENTICATED')
        expect(groupsRead).not.toHaveBeenCalled()
        groupsRead.mockRestore()
    })
})

function readAs(session: AnySession, name: string) {
    return statusOperations.read({ params: { key: null, hasUser: session.user !== null, name }, session })
}

/** Only a user's session has memberships. */
async function memberOf(groupId: number, active: boolean) {
    const { id } = await prisma.user.upsert({
        where: { username: 'test-status-member' },
        create: {
            username: 'test-status-member',
            email: 'test-status-member@test.test',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        update: {},
    })
    const user = await userOperations.read.internalCall({ params: { id } })
    return Session.fromJsObject({ user, permissions: [], memberships: [{ groupId, active, admin: false, order: 100 }] })
}

async function exportedStatuses() {
    const servicesDir = resolve(process.cwd(), 'src/services')
    const files = readdirSync(servicesDir, { recursive: true, encoding: 'utf8' })
        .filter(path => basename(path) === 'status.ts')
    const modules = await Promise.all(files.map(async path => {
        const imported: unknown = await import(join(servicesDir, path))
        const exported: unknown[] = typeof imported === 'object' && imported !== null ? Object.values(imported) : []
        return exported
    }))
    return modules.flat()
}
