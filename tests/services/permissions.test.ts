import { testSession } from 'tests/utils'
import { sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { permissionOperations } from '@/services/permissions/operations'
import { userOperations } from '@/services/users/operations'
import { afterEach, beforeAll, describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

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

async function createTestUser(username: string) {
    return userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
}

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

        for (let round = 0; round < 100; round++) {
            await prisma.groupPermission.deleteMany({ where: { groupId } })
            const answers = await Promise.allSettled(lists.map(list => updateBasedOn(groupId, [], list)))

            const saved = lists.filter((_, index) => answers[index].status === 'fulfilled')
            expect(saved).toHaveLength(1)
            expect(answers.find(({ status }) => status === 'rejected'))
                .toMatchObject({ reason: { errorCode: 'BAD PARAMETERS' } })
            expect((await readPermissionsOfGroup(groupId)).sort()).toEqual([...saved[0]].sort())
        }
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

describe('updateGroupPermission', () => {
    test('granting a permission to a group gives it to the members, and removing it takes it away', async () => {
        const member = await createTestUser('permissionsgrantmember')
        const groupId = await createGroup('perm-grant')
        await addMember(groupId, member.id)
        const session = await sessionWith('permissionsgrantadmin', ['PERMISSION_ADMIN', 'OMBUL_USE'])

        await permissionOperations.updateGroupPermission({
            params: { groupId, permission: 'OMBUL_USE' },
            data: { value: true },
            session,
        })

        expect(await readPermissionsOfGroup(groupId)).toEqual(['OMBUL_USE'])
        expect(await readPermissionsOfUser(member.id)).toContain('OMBUL_USE')

        await permissionOperations.updateGroupPermission({
            params: { groupId, permission: 'OMBUL_USE' },
            data: { value: false },
            session,
        })

        expect(await readPermissionsOfGroup(groupId)).toEqual([])
        expect(await readPermissionsOfUser(member.id)).not.toContain('OMBUL_USE')
    })

    test('invalidates the sessions of the active members of the group', async () => {
        const member = await createTestUser('permissionsinvalidate')
        const groupId = await createGroup('perm-invalidate')
        await addMember(groupId, member.id)
        const { sid, contentRevision } = await sessionTokenOf(member.id, 'credentials')

        await permissionOperations.updateGroupPermission({
            params: { groupId, permission: 'OMBUL_USE' },
            data: { value: true },
            session: await sessionWith('permissionsinvalidateadmin', ['PERMISSION_ADMIN', 'OMBUL_USE']),
        })

        // A JWT issued before this carries the old permissions, so it has to be read again.
        expect(await revisionOf(sid)).toBeGreaterThan(contentRevision)
    })

    test('is refused without PERMISSION_ADMIN', async () => {
        const groupId = await createGroup('perm-refused')

        await expect(permissionOperations.updateGroupPermission({
            params: { groupId, permission: 'OMBUL_USE' },
            data: { value: true },
            session: await sessionWith('permissionsrefuseduse', ['PERMISSION_USE', 'OMBUL_USE']),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        await expect(permissionOperations.updateGroupPermission({
            params: { groupId, permission: 'OMBUL_USE' },
            data: { value: true },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        expect(await readPermissionsOfGroup(groupId)).toEqual([])
    })

    test('a refused removal leaves the permission in place', async () => {
        const groupId = await createGroup('perm-refused-removal', ['OMBUL_USE'])

        await expect(permissionOperations.updateGroupPermission({
            params: { groupId, permission: 'OMBUL_USE' },
            data: { value: false },
            session: await sessionWith('permissionsrefusedremoval', ['PERMISSION_USE', 'OMBUL_USE']),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        expect(await readPermissionsOfGroup(groupId)).toEqual(['OMBUL_USE'])
    })
})

describe('updateDefaultPermissions', () => {
    test('replaces the default permissions, and every user gets the new ones', async () => {
        const user = await createTestUser('permissionsdefaults')
        const session = await sessionWith('permissionsdefaultsadmin', [
            'PERMISSION_ADMIN', 'OMBUL_USE', 'JOBAD_USE', 'COMMITTEE_USE',
        ])

        await permissionOperations.updateDefaultPermissions({
            data: { permissions: ['OMBUL_USE', 'JOBAD_USE'] },
            session,
        })
        expect([...await permissionOperations.readDefaultPermissions({ session: Session.empty() })].sort())
            .toEqual(['JOBAD_USE', 'OMBUL_USE'])

        await permissionOperations.updateDefaultPermissions({
            data: { permissions: ['JOBAD_USE', 'COMMITTEE_USE'] },
            session,
        })
        expect([...await permissionOperations.readDefaultPermissions({ session: Session.empty() })].sort())
            .toEqual(['COMMITTEE_USE', 'JOBAD_USE'])

        const permissions = await readPermissionsOfUser(user.id)
        expect(permissions).toEqual(expect.arrayContaining(['COMMITTEE_USE', 'JOBAD_USE']))
        expect(permissions).not.toContain('OMBUL_USE')
    })

    test('invalidates the session of every user', async () => {
        const user = await createTestUser('permissionsdefaultsinvalidate')
        const { sid, contentRevision } = await sessionTokenOf(user.id, 'credentials')

        await permissionOperations.updateDefaultPermissions({
            data: { permissions: ['JOBAD_USE'] },
            session: await sessionWith('permissionsdefaultsinvalidateadmin', ['PERMISSION_ADMIN', 'JOBAD_USE']),
        })

        expect(await revisionOf(sid)).toBeGreaterThan(contentRevision)
    })

    test('is refused without PERMISSION_ADMIN', async () => {
        await prisma.defaultPermission.create({ data: { permission: 'JOBAD_USE' } })

        await expect(permissionOperations.updateDefaultPermissions({
            data: { permissions: ['OMBUL_USE'] },
            session: await sessionWith('permissionsdefaultsrefused', ['PERMISSION_USE', 'OMBUL_USE']),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        await expect(permissionOperations.updateDefaultPermissions({
            data: { permissions: ['OMBUL_USE'] },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        expect(await permissionOperations.readDefaultPermissions({ session: Session.empty() })).toEqual(['JOBAD_USE'])
    })
})
