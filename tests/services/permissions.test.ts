import { queriesWaitForALock } from 'tests/eventLock'
import { createTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { permissionOperations } from '@/services/permissions/operations'
import { afterEach, beforeAll, beforeEach, describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { Permission, Prisma } from '@/prisma-generated-pn-types'

let currentOrder: number
const testGroupIds: number[] = []
const missingGroupId = 999999

beforeAll(async () => {
    currentOrder = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
})

afterEach(async () => {
    await prisma.defaultPermission.deleteMany()
    await prisma.groupPermission.deleteMany({ where: { groupId: { in: testGroupIds } } })
    await prisma.membership.deleteMany({ where: { groupId: { in: testGroupIds } } })
    await prisma.manualGroup.deleteMany({ where: { groupId: { in: testGroupIds } } })
    await prisma.group.deleteMany({ where: { id: { in: testGroupIds } } })
    testGroupIds.length = 0
})

async function createGroup(shortName: string, permissions: Permission[] = []) {
    const group = await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order: currentOrder,
            manualGroup: { create: { name: shortName, shortName } },
            permissions: { createMany: { data: permissions.map(permission => ({ permission })) } },
        },
    })
    testGroupIds.push(group.id)
    return group.id
}

async function addMember(groupId: number, userId: number, active = true) {
    await prisma.membership.create({
        data: { groupId, userId, order: currentOrder, admin: false, active },
    })
}

/**
 * A session holding the given permissions. A user is attached so a refusal reads as UNAUTHORIZED
 * rather than UNAUTHENTICATED.
 */
async function sessionWith(username: string, permissions: Permission[]) {
    return Session.fromJsObject({
        user: await createTestUser(username),
        permissions,
        memberships: [],
    })
}

const readPermissionsOfUser = (userId: number) => permissionOperations.readPermissionsOfUser.internalCall({
    params: { userId },
})

const readPermissionsOfGroup = async (groupId: number) => (await permissionOperations.readPermissionsOfGroup.internalCall({
    params: { groupId },
})).permissions

/** Runs them all, and lets go of what is held once each waits for a lock. */
async function atOnce(hold: (tx: Prisma.TransactionClient) => Promise<unknown>, runs: (() => Promise<unknown>)[]) {
    const { settling } = await prisma.$transaction(async tx => {
        await hold(tx)
        const started = Promise.allSettled(runs.map(run => run()))
        await queriesWaitForALock(runs.length)
        return { settling: started }
    }, { timeout: 20_000 })
    return await settling
}

/** How many times what a session of the user holds has been marked stale. */
async function revisionOf(sid: string) {
    return (await prisma.loginSession.findUniqueOrThrow({ where: { id: sid } })).contentRevision
}

describe('readPermissionsOfUser', () => {
    test('is the default permissions together with those of every group the user is active in', async () => {
        const user = await createTestUser('permissionsreadone')
        await prisma.defaultPermission.createMany({
            data: [{ permission: 'OMEGA_ORDER_USE' }, { permission: 'JOBAD_USE' }],
        })
        await addMember(await createGroup('perm-read-one-a', ['JOBAD_USE', 'OMBUL_USE']), user.id)
        await addMember(await createGroup('perm-read-one-b', ['COMMITTEE_USE']), user.id)

        const permissions = await readPermissionsOfUser(user.id)

        // A permission held both by default and through a group is only listed once.
        expect([...permissions].sort()).toEqual(['COMMITTEE_USE', 'JOBAD_USE', 'OMBUL_USE', 'OMEGA_ORDER_USE'])
    })

    test('leaves out the permissions of a group the user is no longer active in', async () => {
        const user = await createTestUser('permissionsreadtwo')
        await addMember(await createGroup('perm-read-two-active', ['OMBUL_USE']), user.id)
        await addMember(await createGroup('perm-read-two-former', ['OMBUL_ADMIN']), user.id, false)

        const permissions = await readPermissionsOfUser(user.id)

        expect(permissions).toContain('OMBUL_USE')
        expect(permissions).not.toContain('OMBUL_ADMIN')
    })

    test('a user may read their own permissions, but not those of someone else', async () => {
        const reader = await createTestUser('permissionsreader')
        const other = await createTestUser('permissionsreadother')
        const readerSession = Session.fromJsObject({ user: reader, permissions: [], memberships: [] })

        await expect(permissionOperations.readPermissionsOfUser({
            params: { userId: reader.id },
            session: readerSession,
        })).resolves.toBeInstanceOf(Array)

        await expect(permissionOperations.readPermissionsOfUser({
            params: { userId: other.id },
            session: readerSession,
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        await expect(permissionOperations.readPermissionsOfUser({
            params: { userId: other.id },
            session: await sessionWith('permissionsreaduse', ['PERMISSION_USE']),
        })).resolves.toBeInstanceOf(Array)
    })
})

describe('readPermissionsOfGroup', () => {
    test('gives one with PERMISSION_USE the name and the permissions of the group, and refuses one without', async () => {
        const groupId = await createGroup('perm-read-group', ['OMBUL_USE'])

        await expect(permissionOperations.readPermissionsOfGroup({
            params: { groupId },
            session: await sessionWith('permissionsreadgroup', ['PERMISSION_USE']),
        })).resolves.toMatchObject({ id: groupId, name: 'perm-read-group', permissions: ['OMBUL_USE'] })

        await expect(permissionOperations.readPermissionsOfGroup({
            params: { groupId },
            session: await sessionWith('permissionsreadgroupadmin', ['PERMISSION_ADMIN']),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
    })

    test('finds no group that is not there', async () => {
        await expect(readPermissionsOfGroup(missingGroupId)).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
    })
})

describe('updatePermissionsOfGroup', () => {
    const administrator = testSession({ permissions: ['PERMISSION_ADMIN'] })
    const updateBasedOn = (groupId: number, basedOnPermissions: Permission[], permissions: Permission[]) =>
        permissionOperations.updatePermissionsOfGroup({
            params: { groupId },
            data: { permissions, basedOnPermissions },
            session: administrator,
        })

    /** A save from a page that was opened right before it. */
    const update = async (groupId: number, permissions: Permission[], session: AnySession = administrator) => {
        const held = await prisma.groupPermission.findMany({ where: { groupId } })
        return permissionOperations.updatePermissionsOfGroup({
            params: { groupId },
            data: { permissions, basedOnPermissions: held.map(({ permission }) => permission) },
            session,
        })
    }

    test('replaces the permissions of the group and of its members, and of no other group', async () => {
        const member = await createTestUser('permissionsofgroupmember')
        const groupId = await createGroup('perm-of-group', ['OMBUL_USE', 'JOBAD_USE'])
        const otherId = await createGroup('perm-of-other-group', ['OMBUL_USE'])
        await addMember(groupId, member.id)

        await update(groupId, ['JOBAD_USE', 'COMMITTEE_USE'])
        expect((await readPermissionsOfGroup(groupId)).sort()).toEqual(['COMMITTEE_USE', 'JOBAD_USE'])
        expect((await readPermissionsOfUser(member.id)).sort()).toEqual(['COMMITTEE_USE', 'JOBAD_USE'])
        expect(await readPermissionsOfGroup(otherId)).toEqual(['OMBUL_USE'])

        await update(groupId, [])
        expect(await readPermissionsOfGroup(groupId)).toEqual([])
    })

    test('marks the sessions of the active members stale, and those of no one else', async () => {
        const [member, former] = [await createTestUser('permissionsofstale'), await createTestUser('permissionsofformer')]
        const groupId = await createGroup('perm-of-stale')
        await addMember(groupId, member.id)
        await addMember(groupId, former.id, false)
        const ofMember = await sessionTokenOf(member.id, 'credentials')
        const ofFormer = await sessionTokenOf(former.id, 'credentials')

        await update(groupId, ['OMBUL_USE'])

        expect(await revisionOf(ofMember.sid)).toBeGreaterThan(ofMember.contentRevision)
        expect(await revisionOf(ofFormer.sid)).toBe(ofFormer.contentRevision)
    })

    test('refuses a save based on what the group no longer has, so nothing taken away comes back unseen', async () => {
        const groupId = await createGroup('perm-of-stale-page', ['PERMISSION_ADMIN', 'OMBUL_USE'])
        const opened: Permission[] = ['OMBUL_USE', 'PERMISSION_ADMIN']
        const refusal = { errorCode: 'BAD PARAMETERS' }

        await updateBasedOn(groupId, opened, ['OMBUL_USE'])
        await expect(updateBasedOn(groupId, opened, [...opened, 'CLASS_USE'])).rejects.toMatchObject(refusal)
        expect(await readPermissionsOfGroup(groupId)).toEqual(['OMBUL_USE'])

        // As many as it has, but others.
        await expect(updateBasedOn(groupId, ['CLASS_USE'], [])).rejects.toMatchObject(refusal)
        expect(await readPermissionsOfGroup(groupId)).toEqual(['OMBUL_USE'])
    })

    test('lets one of two saves at once through, and refuses the other', async () => {
        const groupId = await createGroup('perm-of-at-once')
        const lists: Permission[][] = [['OMBUL_USE', 'JOBAD_USE', 'CLASS_USE'], ['COMMITTEE_USE', 'CLASS_USE', 'DOTS_ADMIN']]

        for (let round = 0; round < 10; round++) {
            await prisma.groupPermission.deleteMany({ where: { groupId } })
            const answers = await Promise.allSettled(lists.map(list => updateBasedOn(groupId, [], list)))

            const saved = lists.filter((_, index) => answers[index].status === 'fulfilled')
            expect(saved).toHaveLength(1)
            expect(answers.find(({ status }) => status === 'rejected'))
                .toMatchObject({ reason: { errorCode: 'BAD PARAMETERS' } })
            expect((await readPermissionsOfGroup(groupId)).sort()).toEqual([...saved[0]].sort())
        }
    })

    describe('that would leave no one with both permissions the page of a group asks for', () => {
        const both: Permission[] = ['PERMISSION_ADMIN', 'PERMISSION_USE']
        const refusal = {
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: 'Da ville ingen lenger hatt både «Administrere tilganger» og «Les tilganger til grupper», '
                + 'og ingen kunne gitt dem tilbake. Gi begge til en annen gruppe med aktive medlemmer først.' }],
        }

        test.each<{ taken: Permission, left: Permission, name: string }>([
            { taken: 'PERMISSION_USE', left: 'PERMISSION_ADMIN', name: 'permissionslastuse' },
            { taken: 'PERMISSION_ADMIN', left: 'PERMISSION_USE', name: 'permissionslastadmin' },
        ])('is refused when it takes $taken, also when others have the one it takes', async ({ taken, left, name }) => {
            const [own, other] = [await createTestUser(name), await createTestUser(`${name}other`)]
            const groupId = await createGroup('perm-of-last', both)
            const otherId = await createGroup('perm-of-last-other', [taken])
            await addMember(groupId, own.id)
            await addMember(otherId, other.id)

            await expect(update(groupId, [left])).rejects.toMatchObject(refusal)
            expect((await readPermissionsOfGroup(groupId)).sort()).toEqual(both)

            await update(otherId, both)
            await update(groupId, [left])
            expect(await readPermissionsOfGroup(groupId)).toEqual([left])
        })

        test('is refused when the others are a former member and an archived user', async () => {
            const [own, former, archived] = [
                await createTestUser('permissionsoflast'),
                await createTestUser('permissionsoflastformer'),
                await createTestUser('permissionsoflastarchived'),
            ]
            const groupId = await createGroup('perm-of-last-counted', both)
            const otherId = await createGroup('perm-of-last-not-counted', both)
            await addMember(groupId, own.id)
            await addMember(otherId, former.id, false)
            await addMember(otherId, archived.id)
            await prisma.user.update({ where: { id: archived.id }, data: { archived: true } })

            await expect(update(groupId, [])).rejects.toMatchObject(refusal)
            await update(groupId, [...both, 'OMBUL_USE'])

            await prisma.user.update({ where: { id: archived.id }, data: { archived: false } })
            await update(groupId, [])
            expect(await readPermissionsOfGroup(groupId)).toEqual([])
        })

        test('is refused for one of the last two groups, when each gives up one of the two at once', async () => {
            const groupIds = [await createGroup('perm-of-last-two-a', both), await createGroup('perm-of-last-two-b', both)]
            await addMember(groupIds[0], (await createTestUser('permissionsoflasttwoa')).id)
            await addMember(groupIds[1], (await createTestUser('permissionsoflasttwob')).id)

            const answers = await atOnce(
                tx => tx.$queryRaw`SELECT permission FROM "GroupPermission" WHERE "groupId" = ANY(${groupIds}) FOR UPDATE`,
                both.map((left, index) => () => updateBasedOn(groupIds[index], both, [left])),
            )

            expect(answers.filter(({ status }) => status === 'fulfilled')).toHaveLength(1)
            expect(answers.find(({ status }) => status === 'rejected')).toMatchObject({ reason: refusal })
        })
    })

    describe('beside the end of the last group whose members have both permissions its page asks for', () => {
        const both: Permission[] = ['PERMISSION_ADMIN', 'PERMISSION_USE']
        const refusal = { errorCode: 'BAD PARAMETERS', errors: [{ message: expect.stringContaining('Da ville ingen') }] }
        const pension = (groupId: number) => manualGroupOperations.pension.internalCall({
            params: { groupId },
            data: { pensioned: true },
        })
        const destroy = async (groupId: number) => {
            const { id } = await prisma.manualGroup.findUniqueOrThrow({ where: { groupId } })
            return manualGroupOperations.destroy.internalCall({ params: { id } })
        }

        test.each<{ what: string, end: (groupId: number) => Promise<unknown>, name: string }>([
            { what: 'pensioned', end: pension, name: 'permissionspensioned' },
            { what: 'destroyed', end: destroy, name: 'permissionsdestroyed' },
        ])('it is not $what until another has them', async ({ end, name }) => {
            const [own, other] = [await createTestUser(name), await createTestUser(`${name}other`)]
            const groupId = await createGroup('perm-of-ended', both)
            const otherId = await createGroup('perm-of-ended-other')
            await addMember(groupId, own.id)
            await addMember(otherId, other.id)

            await expect(end(groupId)).rejects.toMatchObject(refusal)
            expect((await readPermissionsOfUser(own.id)).sort()).toEqual(both)
            expect(await prisma.manualGroup.count({ where: { groupId, group: { pensioned: false } } })).toBe(1)

            await end(otherId)
            const heirId = await createGroup('perm-of-ended-heir', both)
            await addMember(heirId, other.id)
            await end(groupId)
            expect(await readPermissionsOfUser(own.id)).toEqual([])
        })

        test.each([
            { what: 'pensioned', end: pension, name: 'permissionspensionedatonce' },
            { what: 'destroyed', end: destroy, name: 'permissionsdestroyedatonce' },
        ])('one of the last two stays when one is $what as the other loses them', async ({ end, name }) => {
            const [one, two] = [await createTestUser(name), await createTestUser(`${name}two`)]
            const groupIds = [await createGroup('perm-of-ended-a', both), await createGroup('perm-of-ended-b', both)]
            await addMember(groupIds[0], one.id)
            await addMember(groupIds[1], two.id)

            const answers = await atOnce(
                tx => tx.$queryRaw`SELECT permission FROM "GroupPermission" WHERE "groupId" = ANY(${groupIds}) FOR UPDATE`,
                [() => end(groupIds[0]), () => updateBasedOn(groupIds[1], both, [])],
            )

            expect(answers.filter(({ status }) => status === 'fulfilled')).toHaveLength(1)
            expect(answers.find(({ status }) => status === 'rejected')).toMatchObject({ reason: refusal })
        })

        test('it is destroyed first and then not found by a save of its permissions that comes meanwhile', async () => {
            const heir = await createTestUser('permissionsdestroyedassaved')
            const groupId = await createGroup('perm-of-ended-as-saved', both)
            await addMember(await createGroup('perm-of-ended-as-saved-heir', both), heir.id)

            const answers = await atOnce(
                tx => tx.$queryRaw`SELECT permission FROM "GroupPermission" WHERE "groupId" = ${groupId} FOR UPDATE`,
                [
                    () => destroy(groupId),
                    async () => {
                        await queriesWaitForALock(1)
                        return await updateBasedOn(groupId, both, [])
                    },
                ],
            )

            expect(answers).toMatchObject([
                { status: 'fulfilled' },
                { status: 'rejected', reason: { errorCode: 'NOT FOUND' } },
            ])
        })
    })

    test('gives the group what everyone has by default, which it then keeps when that is no longer so', async () => {
        const member = await createTestUser('permissionsofdefault')
        const groupId = await createGroup('perm-of-default')
        await addMember(groupId, member.id)
        await prisma.defaultPermission.create({ data: { permission: 'JOBAD_USE' } })

        await update(groupId, ['JOBAD_USE'])
        expect(await readPermissionsOfUser(member.id)).toEqual(['JOBAD_USE'])

        await prisma.defaultPermission.deleteMany()
        expect(await readPermissionsOfUser(member.id)).toEqual(['JOBAD_USE'])
    })

    test('is refused without PERMISSION_ADMIN, and changes nothing', async () => {
        const groupId = await createGroup('perm-of-refused', ['OMBUL_USE'])

        await expect(update(groupId, ['JOBAD_USE'], await sessionWith('permissionsofrefused', ['PERMISSION_USE'])))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(update(groupId, ['JOBAD_USE'], Session.empty())).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        expect(await readPermissionsOfGroup(groupId)).toEqual(['OMBUL_USE'])
    })

    test('is refused for a pensioned group, whose permissions stand until it is brought back', async () => {
        const groupId = await createGroup('perm-of-pensioned', ['OMBUL_USE'])
        const setPensioned = (pensioned: boolean) => prisma.group.update({ where: { id: groupId }, data: { pensioned } })

        await setPensioned(true)
        await expect(update(groupId, ['JOBAD_USE'])).rejects.toMatchObject({
            errors: [{ message: 'Gruppen er pensjonert og kan ikke endres. Gjenopprett den først.' }],
        })
        expect(await readPermissionsOfGroup(groupId)).toEqual(['OMBUL_USE'])

        await setPensioned(false)
        await update(groupId, ['JOBAD_USE'])
        expect(await readPermissionsOfGroup(groupId)).toEqual(['JOBAD_USE'])
    })

    test('refuses a permission that does not exist, and changes nothing', async () => {
        const groupId = await createGroup('perm-of-unknown', ['OMBUL_USE'])
        const permissions: Permission[] = ['JOBAD_USE']
        Reflect.set(permissions, 1, 'NO_SUCH_PERMISSION')

        await expect(update(groupId, permissions)).rejects.toMatchObject({ errorCode: 'BAD DATA' })
        expect(await readPermissionsOfGroup(groupId)).toEqual(['OMBUL_USE'])
    })

    test('finds no group that is not there', async () => {
        await expect(update(missingGroupId, ['JOBAD_USE'])).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
        await expect(update(missingGroupId, [])).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
    })
})

describe('updateDefaultPermissions', () => {
    test('replaces the default permissions, and every user gets the new ones', async () => {
        const user = await createTestUser('permissionsdefaults')
        const session = await sessionWith('permissionsdefaultsadmin', [
            'PERMISSION_ADMIN', 'OMBUL_USE', 'JOBAD_USE', 'COMMITTEE_USE',
        ])

        await permissionOperations.updateDefaultPermissions({
            data: { permissions: ['OMBUL_USE', 'JOBAD_USE'], basedOnPermissions: [] },
            session,
        })
        expect([...await permissionOperations.readDefaultPermissions({ session: Session.empty() })].sort())
            .toEqual(['JOBAD_USE', 'OMBUL_USE'])

        await permissionOperations.updateDefaultPermissions({
            data: { permissions: ['JOBAD_USE', 'COMMITTEE_USE'], basedOnPermissions: ['JOBAD_USE', 'OMBUL_USE'] },
            session,
        })
        expect([...await permissionOperations.readDefaultPermissions({ session: Session.empty() })].sort())
            .toEqual(['COMMITTEE_USE', 'JOBAD_USE'])

        const permissions = await readPermissionsOfUser(user.id)
        expect(permissions).toEqual(expect.arrayContaining(['COMMITTEE_USE', 'JOBAD_USE']))
        expect(permissions).not.toContain('OMBUL_USE')
    })

    describe('of two saves from pages opened on the same permissions', () => {
        const opened: Permission[] = ['OMBUL_USE', 'JOBAD_USE']
        const refusal = {
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: 'Noen andre har lagret tilgangene siden du åpnet dem. Last inn siden på nytt.' }],
        }
        const save = (permissions: Permission[]) => permissionOperations.updateDefaultPermissions({
            data: { permissions, basedOnPermissions: opened },
            session: testSession({ permissions: ['PERMISSION_ADMIN'] }),
        })
        const readDefaults = () => permissionOperations.readDefaultPermissions.internalCall({})

        beforeEach(async () => {
            await prisma.defaultPermission.createMany({ data: opened.map(permission => ({ permission })) })
        })

        test('the later is refused, so nothing taken away comes back unseen', async () => {
            await save(['JOBAD_USE'])

            await expect(save([...opened, 'CLASS_USE'])).rejects.toMatchObject(refusal)
            expect(await readDefaults()).toEqual(['JOBAD_USE'])
        })

        test('one goes through when they come at once', async () => {
            const lists: Permission[][] = [['CLASS_USE'], ['COMMITTEE_USE']]
            const answers = await atOnce(
                tx => tx.$queryRaw`SELECT permission FROM "DefaultPermission" FOR UPDATE`,
                lists.map(list => () => save(list)),
            )

            const saved = lists.filter((_, index) => answers[index].status === 'fulfilled')
            expect(saved).toHaveLength(1)
            expect(answers.find(({ status }) => status === 'rejected')).toMatchObject({ reason: refusal })
            expect(await readDefaults()).toEqual(saved[0])
        })
    })

    test('invalidates the session of every user', async () => {
        const user = await createTestUser('permissionsdefaultsinvalidate')
        const { sid, contentRevision } = await sessionTokenOf(user.id, 'credentials')

        await permissionOperations.updateDefaultPermissions({
            data: { permissions: ['JOBAD_USE'], basedOnPermissions: [] },
            session: await sessionWith('permissionsdefaultsinvalidateadmin', ['PERMISSION_ADMIN', 'JOBAD_USE']),
        })

        expect(await revisionOf(sid)).toBeGreaterThan(contentRevision)
    })

    test('is refused without PERMISSION_ADMIN', async () => {
        await prisma.defaultPermission.create({ data: { permission: 'JOBAD_USE' } })

        await expect(permissionOperations.updateDefaultPermissions({
            data: { permissions: ['OMBUL_USE'], basedOnPermissions: ['JOBAD_USE'] },
            session: await sessionWith('permissionsdefaultsrefused', ['PERMISSION_USE', 'OMBUL_USE']),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        await expect(permissionOperations.updateDefaultPermissions({
            data: { permissions: ['OMBUL_USE'], basedOnPermissions: ['JOBAD_USE'] },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        expect(await permissionOperations.readDefaultPermissions({ session: Session.empty() })).toEqual(['JOBAD_USE'])
    })
})
