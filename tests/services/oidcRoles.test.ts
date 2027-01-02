import { POST as tokenEndpoint } from '@/app/api/oidc/token/route'
import { oidcOperations } from '@/services/auth/oidc/operations'
import { specialOidcServices } from '@/services/auth/oidc/specialServices'
import { oidcRoleOperations } from '@/services/auth/oidc/roles/operations'
import { oidcServiceOperations } from '@/services/auth/oidc/services/operations'
import { loginSessionOperations } from '@/services/auth/loginSessions/operations'
import { statusOidcRoleOperations } from '@/services/status/oidcRoles/operations'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { userOperations } from '@/services/users/operations'
import { prisma } from '@/prisma-pn-client-instance'
import { Session } from '@/auth/session/Session'
import { afterEach, beforeEach, describe, expect, test } from '@jest/globals'
import { decode } from 'jsonwebtoken'
import { NextRequest } from 'next/server'
import { z } from 'zod'
import { createHash, randomBytes } from 'node:crypto'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

const SITE_CLIENT = 'omega.ntnu.no'
const SITE_URI = 'https://omega.ntnu.no/api/sso/callback'
// The status page of .env.default.
const STATUS_CLIENT = 'status.localhost'
const STATUS_URI = 'http://status.localhost:4031/api/sign-in/callback'

const admin = Session.fromJsObject({ user: null, permissions: ['OIDC_ADMIN'], memberships: [] })
const statusAdmin = Session.fromJsObject({ user: null, permissions: ['STATUS_ADMIN'], memberships: [] })
const groupAdmin = Session.fromJsObject({ user: null, permissions: ['MANUAL_GROUP_ADMIN'], memberships: [] })
/** Every permission near by, and not the one that is asked for. */
const others = Session.fromJsObject({
    user: null, permissions: ['PERMISSION_ADMIN', 'MANUAL_GROUP_ADMIN', 'MAILSERVER_ADMIN', 'STATUS_ADMIN'], memberships: [],
})

const refused = (call: Promise<unknown>, errorCode: string) => expect(call).rejects.toMatchObject({ errorCode })

let user: { id: number, sid: string, session: AnySession }

beforeEach(async () => {
    const { id } = await prisma.user.create({
        data: {
            username: 'test-oidc-roles',
            email: 'test-oidc-roles@test.test',
            firstname: 'Ola',
            lastname: 'Nordmann',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            credentials: { create: { passwordHash: 'x' } },
        },
    })
    const { sid } = await loginSessionOperations.internal.start.internalCall({ data: { userId: id } })
    const readUser = await userOperations.read.internalCall({ params: { id } })
    user = { id, sid, session: Session.fromJsObject({ user: readUser, permissions: [], memberships: [], sid }) }
})

afterEach(async () => {
    await prisma.oidcService.deleteMany()
    await prisma.oidcRole.deleteMany()
    await prisma.membership.deleteMany({ where: { user: { username: { startsWith: 'test-oidc-roles' } } } })
    await prisma.user.deleteMany({ where: { username: { startsWith: 'test-oidc-roles' } } })
    await prisma.manualGroup.deleteMany({ where: { shortName: { startsWith: 'oidcrole' } } })
    await prisma.interestGroup.deleteMany({ where: { name: 'Gruppe a' } })
    await prisma.group.deleteMany({ where: { groupType: 'MANUAL_GROUP', manualGroup: null } })
    await prisma.group.deleteMany({ where: { groupType: 'INTEREST_GROUP', interestGroup: null } })
})

const callbackOf = (clientId: string) =>
    ({ [SITE_CLIENT]: SITE_URI, [STATUS_CLIENT]: STATUS_URI })[clientId] ?? `https://${clientId}/callback`

const userinfoOf = (accessToken: string) => oidcOperations.userinfo({ params: { accessToken }, session: Session.empty() })

async function createRole(name: string) {
    await oidcRoleOperations.create({ data: { name, description: 'En rolle' }, session: admin })
    return (await prisma.oidcRole.findUniqueOrThrow({ where: { name } })).id
}

/** A group, which the user is in when `active` is given: as an active member, or as one who has left. */
async function createGroup(shortName: string, { active }: { active?: boolean } = {}) {
    const group = await manualGroupOperations.create({
        data: { name: `Gruppe ${shortName}`, shortName: `oidcrole${shortName}` }, session: groupAdmin,
    })
    if (active !== undefined) {
        await addMember(group.groupId, user.id, active)
    }
    return group
}

async function addMember(groupId: number, userId: number, active: boolean) {
    const { order } = await prisma.group.findUniqueOrThrow({ where: { id: groupId } })
    await prisma.membership.create({ data: { groupId, userId, order, active, admin: false } })
}

const connect = (roleId: number, groupId: number) =>
    oidcRoleOperations.groups.connectGroup({ params: { roleId }, data: { groupId }, session: admin })

const { readDetails, writeNotices } = statusOidcRoleOperations

const details = () => readDetails.read({ session: statusAdmin })

async function connectDetails(groupId: number) {
    await readDetails.groups.connectGroup({
        params: { roleId: (await details()).id }, data: { groupId }, session: statusAdmin,
    })
}

const givePermission = (groupId: number, permission: Permission) =>
    prisma.groupPermission.create({ data: { groupId, permission } })

async function createService(clientId: string, roleIds: number[], scopes: ('openid' | 'roles')[] = ['openid', 'roles']) {
    await oidcServiceOperations.create({
        data: { name: clientId, clientId, redirectUris: [callbackOf(clientId)], scopes, withSecret: false }, session: admin,
    })
    const { id } = await prisma.oidcService.findUniqueOrThrow({ where: { clientId } })
    await oidcServiceOperations.setRoles({ params: { id }, data: { roleIds, basedOnRoleIds: [] }, session: admin })
    return id
}

/** The user's sign in to a service: what each token and the userinfo say, and the access token to ask again with. */
async function signIn(clientId: string, scope = 'openid roles') {
    const verifier = randomBytes(32).toString('base64url')
    const { code } = await oidcOperations.issueCode({
        params: {
            clientId,
            redirectUri: callbackOf(clientId),
            responseType: 'code',
            scope,
            state: 's',
            nonce: 'n',
            codeChallenge: createHash('sha256').update(verifier).digest('base64url'),
            codeChallengeMethod: 'S256',
            provider: 'credentials',
            sid: user.sid,
        },
        session: user.session,
    })
    const response = await tokenEndpoint(new NextRequest('https://omega.ntnu.no/api/oidc/token', {
        method: 'POST',
        headers: { host: SITE_CLIENT, 'x-forwarded-proto': 'https' },
        body: new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: clientId,
            redirect_uri: callbackOf(clientId),
            code,
            code_verifier: verifier,
        }),
    }))
    const answer = z.object({ scope: z.string(), id_token: z.string(), access_token: z.string() })
        .parse(await response.json())
    return {
        accessToken: answer.access_token,
        scope: answer.scope,
        told: [decode(answer.id_token), decode(answer.access_token), await userinfoOf(answer.access_token)],
    }
}

/** That each of the ID token, the access token and the userinfo tells of these roles and no other. */
async function expectRoles(clientId: string, roles: string[]) {
    const { told } = await signIn(clientId)
    expect(told).toMatchObject([{ roles }, { roles }, { roles }])
}

describe('the roles', () => {
    test('are for OIDC_ADMIN alone, in every operation', async () => {
        const roleId = await createRole('BOARD')
        const { groupId } = await createGroup('a')
        const id = await createService('a.example', [])
        for (const session of [others, user.session, Session.empty()]) {
            const attempts = [
                oidcRoleOperations.create({ data: { name: 'OTHER', description: 'En rolle' }, session }),
                oidcRoleOperations.update({ params: { roleId }, data: { description: 'Endret' }, session }),
                oidcRoleOperations.destroy({ params: { roleId }, session }),
                oidcRoleOperations.readAll({ session }),
                oidcRoleOperations.readSpecial({ session }),
                oidcRoleOperations.groups.readGroups({ session }),
                oidcRoleOperations.groups.connectGroup({ params: { roleId }, data: { groupId }, session }),
                oidcRoleOperations.groups.disconnectGroup({ params: { roleId, groupId }, session }),
                oidcServiceOperations.setRoles({ params: { id }, data: { roleIds: [roleId], basedOnRoleIds: [] }, session }),
            ]
            for (const attempt of attempts) {
                await expect(attempt).rejects.toMatchObject({
                    errorCode: expect.stringMatching(/^(UNAUTHORIZED|UNAUTHENTICATED)$/),
                })
            }
        }
        expect(await oidcRoleOperations.readAll({ session: admin }))
            .toMatchObject([{ name: 'BOARD', description: 'En rolle', groups: [] }])
        expect(await prisma.oidcServiceRole.count()).toBe(0)
    })

    test('have a name of their own, of a plain form, that no change touches', async () => {
        for (const name of ['board', 'BOARD-1', '1BOARD', '_BOARD', 'STYRET Å', '', 'A'.repeat(51)]) {
            await refused(oidcRoleOperations.create({ data: { name, description: 'En rolle' }, session: admin }), 'BAD DATA')
        }
        const roleId = await createRole('BOARD_1')
        await refused(createRole('BOARD_1'), 'DUPLICATE')
        await oidcRoleOperations.update<'UNSAFE'>({
            params: { roleId }, data: { name: 'OTHER', description: 'Ny' }, session: admin,
        }).catch(() => undefined)
        expect(await prisma.oidcRole.findMany()).toMatchObject([{ name: 'BOARD_1' }])
    })

    test('have a description of 2 to 300 characters', async () => {
        const roleId = await createRole('BOARD')
        for (const description of ['', ' x ', 'x'.repeat(301)]) {
            await refused(oidcRoleOperations.create({ data: { name: 'OTHER', description }, session: admin }), 'BAD DATA')
            await refused(
                oidcRoleOperations.update({ params: { roleId }, data: { description }, session: admin }), 'BAD DATA',
            )
        }
        for (const description of ['xy', 'x'.repeat(300)]) {
            await oidcRoleOperations.update({ params: { roleId }, data: { description }, session: admin })
            expect(await prisma.oidcRole.findMany()).toMatchObject([{ name: 'BOARD', description }])
        }
    })

    test('of a service are not set from others than it has now, so none that was taken comes back', async () => {
        const [first, second] = [await createRole('FIRST'), await createRole('SECOND')]
        const id = await createService('a.example', [first, second])
        const set = (roleIds: number[], basedOnRoleIds: number[]) =>
            oidcServiceOperations.setRoles({ params: { id }, data: { roleIds, basedOnRoleIds }, session: admin })
        const read = async () =>
            (await prisma.oidcServiceRole.findMany({ where: { serviceId: id } })).map(({ roleId }) => roleId)

        await set([second], [second, first])
        await refused(set([first, second], [first, second]), 'BAD PARAMETERS')
        await refused(set([], []), 'BAD PARAMETERS')
        await refused(set([], [first]), 'BAD PARAMETERS')
        expect(await read()).toEqual([second])
    })

    test('of a service are one of two lists saved at once, and never both', async () => {
        const [first, second] = [await createRole('FIRST'), await createRole('SECOND')]
        const id = await createService('a.example', [])
        // One pair may come one after the other by itself, so there are several.
        for (let pair = 0; pair < 10; pair++) {
            await prisma.oidcServiceRole.deleteMany()
            const saves = await Promise.allSettled([first, second].map(role => oidcServiceOperations.setRoles({
                params: { id }, data: { roleIds: [role], basedOnRoleIds: [] }, session: admin,
            })))
            const taken = [first, second].filter((_, index) => saves[index].status === 'fulfilled')
            expect(taken).toHaveLength(1)
            expect((await prisma.oidcServiceRole.findMany()).map(({ roleId }) => roleId)).toEqual(taken)
        }
    })

    test('are read with their groups, and each service with the roles it reads', async () => {
        const board = await createRole('BOARD')
        const { groupId } = await createGroup('a')
        await connect(board, groupId)
        await refused(connect(board, groupId), 'DUPLICATE')
        await createService('a.example', [board, board])
        expect(await oidcRoleOperations.readAll({ session: admin }))
            .toEqual([{
                id: board,
                name: 'BOARD',
                description: 'En rolle',
                groups: [{ id: groupId, groupType: 'MANUAL_GROUP', name: 'Gruppe a' }],
            }])
        expect(await oidcServiceOperations.readAll({ session: admin }))
            .toMatchObject([{ clientId: 'a.example', roles: [{ id: board, name: 'BOARD' }] }])
    })
})

describe('the groups to choose from', () => {
    test('are every group but the pensioned, by name', async () => {
        const [second, first, pensioned] = [await createGroup('å'), await createGroup('b'), await createGroup('c')]
        await prisma.group.update({ where: { id: pensioned.groupId }, data: { pensioned: true } })
        const groups = await oidcRoleOperations.groups.readGroups({ session: admin })
        expect(groups.filter(({ name }) => name.startsWith('Gruppe '))).toEqual([
            { id: first.groupId, groupType: 'MANUAL_GROUP', name: 'Gruppe b' },
            { id: second.groupId, groupType: 'MANUAL_GROUP', name: 'Gruppe å' },
        ])
    })

    test('are told apart by their type when they have the same name, there and in the role', async () => {
        const manual = await createGroup('a')
        const { groupId } = await interestGroupOperations.create({
            data: { name: 'Gruppe a' },
            session: Session.fromJsObject({ user: null, permissions: ['INTEREST_GROUP_ADMIN'], memberships: [] }),
        })
        const alike = [
            { id: groupId, groupType: 'INTEREST_GROUP', name: 'Gruppe a' },
            { id: manual.groupId, groupType: 'MANUAL_GROUP', name: 'Gruppe a' },
        ]
        const role = await createRole('BOARD')
        for (const { id } of alike) await connect(role, id)
        const groups = await oidcRoleOperations.groups.readGroups({ session: admin })
        const [{ groups: having }] = await oidcRoleOperations.readAll({ session: admin })
        for (const read of [groups.filter(({ name }) => name === 'Gruppe a'), having]) {
            expect(read).toHaveLength(2)
            expect(read).toEqual(expect.arrayContaining(alike))
        }
    })

    test('are given no role by hand when pensioned, nor by a form where none is picked', async () => {
        const roleId = await createRole('BOARD')
        const { groupId } = await createGroup('a')
        await prisma.group.update({ where: { id: groupId }, data: { pensioned: true } })
        await refused(connect(roleId, groupId), 'BAD PARAMETERS')
        await refused(oidcRoleOperations.groups.connectGroup({
            params: { roleId }, data: { groupId: null }, session: admin,
        }), 'BAD DATA')
        expect(await prisma.oidcRoleGroup.count()).toBe(0)
    })

    test('do not fail for one that is invalid, nor do the roles it has', async () => {
        const { order } = await prisma.omegaOrder.findFirstOrThrow()
        const { id } = await prisma.group.create({ data: { groupType: 'MANUAL_GROUP', order } })
        await connect(await createRole('BOARD'), id)
        const invalid = { id, groupType: 'MANUAL_GROUP', name: `Ugyldig gruppe ${id}` }
        expect(await oidcRoleOperations.groups.readGroups({ session: admin })).toContainEqual(invalid)
        expect(await oidcRoleOperations.readAll({ session: admin })).toMatchObject([{ name: 'BOARD', groups: [invalid] }])
    })
})

describe('a service is told', () => {
    test('the roles it reads that the user has by an active membership, and no other', async () => {
        const [held, alsoHeld, left, someoneElses, unread] = await Promise.all(
            ['HELD', 'ALSO_HELD', 'LEFT', 'SOMEONE_ELSES', 'UNREAD'].map(createRole),
        )
        const member = await createGroup('member', { active: true })
        const second = await createGroup('second', { active: true })
        const former = await createGroup('former', { active: false })
        const stranger = await createGroup('stranger')
        const someoneElse = await prisma.user.create({
            data: {
                username: 'test-oidc-roles-other',
                email: 'test-oidc-roles-other@test.test',
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
            },
        })
        await addMember(stranger.groupId, someoneElse.id, true)
        await connect(held, member.groupId)
        await connect(held, second.groupId)
        await connect(alsoHeld, second.groupId)
        await connect(left, former.groupId)
        await connect(someoneElses, stranger.groupId)
        await connect(unread, member.groupId)
        await createService('a.example', [held, alsoHeld, left, someoneElses])
        await createService('b.example', [unread])

        await expectRoles('a.example', ['ALSO_HELD', 'HELD'])
        await expectRoles('b.example', ['UNREAD'])
    })

    test('an empty list where the user has none of its roles, or it reads none', async () => {
        const role = await createRole('BOARD')
        await connect(role, (await createGroup('a')).groupId)
        await createService('a.example', [role])
        await createService('b.example', [])
        await expectRoles('a.example', [])
        await expectRoles('b.example', [])
    })

    test('nothing of roles without the scope, asked for or given', async () => {
        const role = await createRole('BOARD')
        await connect(role, (await createGroup('a', { active: true })).groupId)
        await createService('a.example', [role])
        await createService('b.example', [role], ['openid'])
        for (const { scope, told } of [await signIn('a.example', 'openid'), await signIn('b.example')]) {
            expect(scope).toBe('openid')
            for (const claims of told) expect(claims).not.toHaveProperty('roles')
        }
    })

    test('nothing of roles where the code declares it without them', async () => {
        const role = await createRole('BOARD')
        await connect(role, (await createGroup('a', { active: true })).groupId)
        const { scope, told } = await signIn(SITE_CLIENT)
        expect(scope).toBe('openid')
        for (const claims of told) expect(claims).not.toHaveProperty('roles')
    })
})

describe('the status page, a service the code declares,', () => {
    test('reads its two roles, as no other such service does', () => {
        const reading = specialOidcServices.filter(({ roles, scopes }) => roles.length > 0 || scopes.includes('roles'))
        expect(reading).toMatchObject([{
            name: 'Statussiden', scopes: ['openid', 'roles'], roles: ['STATUS_READ_DETAILS', 'STATUS_WRITE_NOTICES'],
        }])
    })

    test('is told of a user without either an empty list, and neither name nor email', async () => {
        const { scope, told } = await signIn(STATUS_CLIENT, 'openid roles profile email')
        expect(scope).toBe('openid roles')
        for (const claims of told) {
            expect(claims).toMatchObject({ sub: String(user.id), roles: [] })
            expect(claims).not.toHaveProperty('name')
            expect(claims).not.toHaveProperty('email')
        }
    })

    test('is told of both for those with STATUS_ADMIN, also before anyone has read a role', async () => {
        const { groupId } = await createGroup('a', { active: true })
        await givePermission(groupId, 'STATUS_ADMIN')
        await expectRoles(STATUS_CLIENT, ['STATUS_READ_DETAILS', 'STATUS_WRITE_NOTICES'])
        expect(await prisma.oidcRole.count()).toBe(0)

        await prisma.membership.updateMany({ where: { groupId }, data: { active: false } })
        await expectRoles(STATUS_CLIENT, [])
    })

    test('is told of the role an active member of a group has, and of no role it does not read', async () => {
        const [member, former] = [await createGroup('a', { active: true }), await createGroup('b', { active: false })]
        await connect(await createRole('BOARD'), member.groupId)
        await connectDetails(former.groupId)
        await expectRoles(STATUS_CLIENT, [])
        await connectDetails(member.groupId)
        await expectRoles(STATUS_CLIENT, ['STATUS_READ_DETAILS'])
    })

    test('is not told of a dynamic role that had the name before the code did', async () => {
        const { groupId } = await createGroup('a', { active: true })
        await prisma.oidcRole.create({
            data: { name: 'STATUS_READ_DETAILS', description: 'En rolle', groups: { create: { groupId } } },
        })
        await expectRoles(STATUS_CLIENT, [])
    })
})

describe('a role is gone at once, at the next sign in and in the userinfo of a token already given,', () => {
    type Given = { role: number, serviceId: number, group: Awaited<ReturnType<typeof createGroup>> }

    test.each<[string, (given: Given) => Promise<unknown>]>([
        ['when the user has left the group', ({ group: { groupId } }) =>
            prisma.membership.updateMany({ where: { groupId }, data: { active: false } })],
        ['when the group is disconnected', ({ role, group: { groupId } }) =>
            oidcRoleOperations.groups.disconnectGroup({ params: { roleId: role, groupId }, session: admin })],
        ['when the group is removed', ({ group }) =>
            manualGroupOperations.destroy({ params: { id: group.id }, session: groupAdmin })],
        ['when the service no longer reads it', ({ role, serviceId }) => oidcServiceOperations.setRoles({
            params: { id: serviceId }, data: { roleIds: [], basedOnRoleIds: [role] }, session: admin,
        })],
        ['when the role is removed', ({ role }) =>
            oidcRoleOperations.destroy({ params: { roleId: role }, session: admin })],
    ])('%s', async (_, take) => {
        const role = await createRole('BOARD')
        const group = await createGroup('a', { active: true })
        await connect(role, group.groupId)
        const serviceId = await createService('a.example', [role])
        const { accessToken, told } = await signIn('a.example')
        expect(told).toMatchObject([{ roles: ['BOARD'] }, { roles: ['BOARD'] }, { roles: ['BOARD'] }])

        await take({ role, serviceId, group })
        expect(await userinfoOf(accessToken)).toMatchObject({ roles: [] })
        await expectRoles('a.example', [])
    })

    test('and a service or a group that is removed leaves the role standing', async () => {
        const role = await createRole('BOARD')
        const group = await createGroup('a')
        await connect(role, group.groupId)
        const id = await createService('a.example', [role])
        await oidcServiceOperations.destroy({ params: { id }, session: admin })
        await manualGroupOperations.destroy({ params: { id: group.id }, session: groupAdmin })
        expect(await oidcRoleOperations.readAll({ session: admin })).toMatchObject([{ name: 'BOARD', groups: [] }])
        expect(await prisma.oidcServiceRole.count()).toBe(0)
    })
})

describe('the special roles', () => {
    test('are made by whoever reads them first, once, and follow the code', async () => {
        await Promise.all([details(), details(), oidcRoleOperations.readSpecial({ session: admin })])
        const { id } = await prisma.oidcRole.update({
            where: { special: 'STATUS_READ_DETAILS' }, data: { description: 'Gammel' },
        })
        const read = await details()
        expect(read).toMatchObject({
            id, name: 'STATUS_READ_DETAILS', administersBy: 'STATUS_ADMIN', alwaysHas: 'STATUS_ADMIN', groups: [],
        })
        expect(read.description).not.toBe('Gammel')
        expect(await prisma.oidcRole.findMany({ orderBy: { name: 'asc' }, select: { name: true, special: true } })).toEqual([
            { name: 'STATUS_READ_DETAILS', special: 'STATUS_READ_DETAILS' },
            { name: 'STATUS_WRITE_NOTICES', special: 'STATUS_WRITE_NOTICES' },
        ])
        expect(await oidcRoleOperations.readAll({ session: admin })).toEqual([])
    })

    test('are read also where a pod of another release writes its description at the same time', async () => {
        const { id } = await prisma.oidcRole.create({
            data: { special: 'STATUS_READ_DETAILS', name: 'STATUS_READ_DETAILS', description: 'Gammel' },
        })
        // The other writes its own again before the row is read, which is as if ours were never written.
        await prisma.$executeRaw`
            CREATE FUNCTION skip_update() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RETURN NULL; END'`
        try {
            await prisma.$executeRaw`
                CREATE TRIGGER skip_update BEFORE UPDATE ON "OidcRole" FOR EACH ROW EXECUTE FUNCTION skip_update()`
            expect(await details()).toMatchObject({ id })
        } finally {
            await prisma.$executeRaw`DROP FUNCTION skip_update CASCADE`
        }
    })

    test('are for those who administer them, and OIDC_ADMIN alone is not one', async () => {
        const { groupId } = await createGroup('a')
        const { id: roleId } = await details()
        for (const session of [admin, groupAdmin, user.session, Session.empty()]) {
            for (const attempt of [
                readDetails.read({ session }),
                readDetails.groups.readGroups({ session }),
                readDetails.groups.connectGroup({ params: { roleId }, data: { groupId }, session }),
                readDetails.groups.disconnectGroup({ params: { roleId, groupId }, session }),
                writeNotices.read({ session }),
                writeNotices.groups.connectGroup({ params: { roleId }, data: { groupId }, session }),
            ]) {
                await expect(attempt).rejects.toMatchObject({
                    errorCode: expect.stringMatching(/^(UNAUTHORIZED|UNAUTHENTICATED)$/),
                })
            }
        }
        await connectDetails(groupId)
        expect(await details()).toMatchObject({ groups: [{ id: groupId, groupType: 'MANUAL_GROUP', name: 'Gruppe a' }] })
        await readDetails.groups.disconnectGroup({ params: { roleId, groupId }, session: statusAdmin })
        expect(await details()).toMatchObject({ groups: [] })
    })

    describe('by the id of a role sent by hand,', () => {
        /** The two special roles and a dynamic one, all given to `having` and none to `other`. */
        async function createRoles() {
            const [{ groupId: having }, { groupId: other }] = [await createGroup('a'), await createGroup('b')]
            const dynamic = await createRole('BOARD')
            const [first, second] = [(await details()).id, (await writeNotices.read({ session: statusAdmin })).id]
            await prisma.oidcRoleGroup.createMany({
                data: [dynamic, first, second].map(roleId => ({ roleId, groupId: having })),
            })
            const before = await prisma.oidcRole.findMany({ include: { groups: true }, orderBy: { id: 'asc' } })
            const expectUnchanged = async () =>
                expect(await prisma.oidcRole.findMany({ include: { groups: true }, orderBy: { id: 'asc' } })).toEqual(before)
            return { having, other, dynamic, readDetailsId: first, writeNoticesId: second, expectUnchanged }
        }

        test('OIDC_ADMIN neither gives a special role to a group nor takes it from one', async () => {
            const { having, other, readDetailsId, writeNoticesId, expectUnchanged } = await createRoles()
            const { connectGroup, disconnectGroup } = oidcRoleOperations.groups
            for (const roleId of [readDetailsId, writeNoticesId]) {
                await refused(connectGroup({ params: { roleId }, data: { groupId: other }, session: admin }), 'DISSALLOWED')
                await refused(disconnectGroup({ params: { roleId, groupId: having }, session: admin }), 'DISSALLOWED')
            }
            await expectUnchanged()
        })

        test('OIDC_ADMIN neither changes nor removes a special role', async () => {
            const { readDetailsId, writeNoticesId, expectUnchanged } = await createRoles()
            for (const roleId of [readDetailsId, writeNoticesId]) {
                await refused(
                    oidcRoleOperations.update({ params: { roleId }, data: { description: 'Endret' }, session: admin }),
                    'NOT FOUND',
                )
                await refused(oidcRoleOperations.destroy({ params: { roleId }, session: admin }), 'NOT FOUND')
            }
            await expectUnchanged()
        })

        test('whoever administers a special role reaches no dynamic role and no other special one through it', async () => {
            const { having, other, dynamic, readDetailsId, writeNoticesId, expectUnchanged } = await createRoles()
            for (const [{ groups }, outOfReach] of [
                [readDetails, [dynamic, writeNoticesId, 0]],
                [writeNotices, [dynamic, readDetailsId, 0]],
            ] as const) {
                for (const roleId of outOfReach) {
                    await refused(groups.connectGroup({
                        params: { roleId }, data: { groupId: other }, session: statusAdmin,
                    }), 'DISSALLOWED')
                    await refused(groups.disconnectGroup({
                        params: { roleId, groupId: having }, session: statusAdmin,
                    }), 'DISSALLOWED')
                }
            }
            await expectUnchanged()
        })
    })

    test('keep their names from the dynamic roles', async () => {
        await refused(createRole('STATUS_READ_DETAILS'), 'DUPLICATE')
        await refused(createRole(' STATUS_WRITE_NOTICES '), 'DUPLICATE')
        expect(await prisma.oidcRole.count()).toBe(0)
    })

    test('take their name from a dynamic role that had it, which keeps its groups and services under another', async () => {
        const { id } = await prisma.oidcRole.create({ data: { name: 'STATUS_READ_DETAILS', description: 'En rolle' } })
        const { groupId } = await createGroup('a', { active: true })
        await connect(id, groupId)
        await createService('a.example', [id])
        await expectRoles('a.example', [])
        // One with the id after an underscore does not stand in the way, and no other can have a hyphen.
        const near = await createRole(`STATUS_READ_DETAILS_${id}`)
        await refused(createRole(`STATUS_READ_DETAILS-${id}`), 'BAD DATA')

        const special = await details()
        expect(special).toMatchObject({ name: 'STATUS_READ_DETAILS', groups: [] })
        expect(special.id).not.toBe(id)
        expect(await oidcRoleOperations.readAll({ session: admin }))
            .toEqual(expect.arrayContaining([
                expect.objectContaining({
                    id, name: `STATUS_READ_DETAILS-${id}`, groups: [expect.objectContaining({ id: groupId })],
                }),
                expect.objectContaining({ id: near, name: `STATUS_READ_DETAILS_${id}`, groups: [] }),
            ]))
        await expectRoles('a.example', [`STATUS_READ_DETAILS-${id}`])
    })

    test('are told to a service OIDC_ADMIN lets read them, for the active members of their groups', async () => {
        const [member, former] = [await createGroup('a', { active: true }), await createGroup('b', { active: false })]
        const roles = await oidcRoleOperations.readSpecial({ session: admin })
        await createService('a.example', roles.map(({ id }) => id))
        await createService('b.example', [])
        await expectRoles('a.example', [])

        await connectDetails(former.groupId)
        await expectRoles('a.example', [])
        await connectDetails(member.groupId)
        await expectRoles('a.example', ['STATUS_READ_DETAILS'])
        await expectRoles('b.example', [])
    })

    test('are always had by those with STATUS_ADMIN, until they lose it, and no dynamic role is', async () => {
        const { groupId } = await createGroup('a', { active: true })
        const special = await oidcRoleOperations.readSpecial({ session: admin })
        await createService('a.example', [await createRole('BOARD'), ...special.map(({ id }) => id)])
        await givePermission(groupId, 'OIDC_ADMIN')
        await expectRoles('a.example', [])

        await givePermission(groupId, 'STATUS_ADMIN')
        const { accessToken } = await signIn('a.example')
        await expectRoles('a.example', ['STATUS_READ_DETAILS', 'STATUS_WRITE_NOTICES'])

        await prisma.membership.updateMany({ where: { groupId }, data: { active: false } })
        await expectRoles('a.example', [])
        await prisma.membership.updateMany({ where: { groupId }, data: { active: true } })
        await prisma.groupPermission.deleteMany({ where: { groupId, permission: 'STATUS_ADMIN' } })
        await expectRoles('a.example', [])
        expect(await userinfoOf(accessToken)).toMatchObject({ roles: [] })
    })
})
