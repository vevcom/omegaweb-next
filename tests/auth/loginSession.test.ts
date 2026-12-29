import { authOptions } from '@/auth/nextAuth/authOptions'
import { sessionMaxAge } from '@/auth/nextAuth/constants'
import { companySessionTokenOf, sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { generateVerifyEmailJWT } from '@/services/accountFlows/tokens'
import { companyOperations } from '@/services/careers/companies/operations'
import { companyUserAuthOperations } from '@/services/careers/companies/users/auth/operations'
import { companyUserOperations } from '@/services/careers/companies/users/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { loginSessionExtendedEvery, loginSessionLifetime } from '@/services/auth/loginSessions/constants'
import { permissionOperations } from '@/services/permissions/operations'
import { userOperations } from '@/services/users/operations'
import { workers } from '@/workers/definitions'
import { recordSentMail } from 'tests/utils'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { Permission, User } from '@/prisma-generated-pn-types'
import type { JWT } from 'next-auth/jwt'

const PASSWORD = 'et-nytt-passord-123'
const secret = 'the-secret-of-the-test'

let counter = 0
let companyId: number

async function createUser() {
    const username = `innlogging-${++counter}`
    return prisma.user.create({
        data: {
            username,
            email: `${username}@example.com`,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            credentials: { create: { passwordHash: 'x' } },
        },
    })
}

function createCompanyUser() {
    return prisma.companyUser.create({
        data: {
            companyId,
            email: `innlogging-bedrift-${++counter}@example.com`,
            firstname: 'Kari',
            lastname: 'Nordmann',
            credentials: { create: { passwordHash: 'x' } },
        },
    })
}

/** The cookie of a token, as NextAuth writes it. */
async function cookieOf(token: JWT) {
    const encode = authOptions.jwt?.encode
    if (!encode) throw new Error('authOptions has no jwt encoder')
    return encode({ token, secret })
}

/** The token the next request with the cookie is read by, null when it is not signed in. */
async function requestWith(cookie: string) {
    const decode = authOptions.jwt?.decode
    if (!decode) throw new Error('authOptions has no jwt decoder')
    return decode({ token: cookie, secret })
}

const logIn = async (userId: number) => cookieOf(await sessionTokenOf(userId, 'credentials'))
const logInCompanyUser = async (companyUserId: number) => cookieOf(await companySessionTokenOf(companyUserId))

beforeAll(async () => {
    companyId = (await prisma.company.create({ data: { name: 'Innlogging AS', description: '' } })).id
})

describe('a session token', () => {
    test('is refused without the id of a login session, and with one that is gone', async () => {
        const token = await sessionTokenOf((await createUser()).id, 'credentials')
        const { sid, ...withoutSid } = token
        expect(await requestWith(await cookieOf(token))).toMatchObject({ sid })

        expect(await requestWith(await cookieOf(Object.assign(withoutSid, { sid: '' })))).toBeNull()
        await prisma.loginSession.delete({ where: { id: sid } })
        expect(await requestWith(await cookieOf(token))).toBeNull()
    })

    test('never gives the browser the id of its login session', async () => {
        const token = await sessionTokenOf((await createUser()).id, 'credentials')
        const sessionCallback = authOptions.callbacks?.session
        if (!sessionCallback) throw new Error('authOptions has no session callback')
        const session = await sessionCallback({
            session: { expires: '', user: null, companyUser: null, permissions: [], memberships: [] },
            token,
            user: { id: '', email: '', emailVerified: null },
            newSession: undefined,
            trigger: 'update',
        })
        expect(session.user).toMatchObject({ id: token.user?.id })
        expect(JSON.stringify(session)).not.toContain(token.sid)
    })

    test('is refused while its user is archived, and without what they signed in with', async () => {
        const user = await createUser()
        const cookie = await logIn(user.id)
        const feideCookie = await cookieOf(await sessionTokenOf(user.id, 'feide'))
        expect(await requestWith(feideCookie)).toBeNull()

        await prisma.user.update({ where: { id: user.id }, data: { archived: true } })
        expect(await requestWith(cookie)).toBeNull()
        await prisma.user.update({ where: { id: user.id }, data: { archived: false } })
        expect(await requestWith(cookie)).not.toBeNull()

        await prisma.credentials.delete({ where: { userId: user.id } })
        expect(await requestWith(cookie)).toBeNull()
    })
})

describe('a password change', () => {
    test('ends every session of the user, and no one else\'s', async () => {
        const user = await createUser()
        const cookies = [await logIn(user.id), await logIn(user.id)]
        const other = await logIn((await createUser()).id)

        await userOperations.updatePassword.internalCall({
            params: { id: user.id },
            data: { password: PASSWORD, confirmPassword: PASSWORD },
        })

        expect(await Promise.all(cookies.map(requestWith))).toEqual([null, null])
        expect(await requestWith(other)).not.toBeNull()
        expect(await requestWith(await logIn(user.id))).toMatchObject({ user: { id: user.id } })
    })
})

describe('what a session holds is read anew at the next request', () => {
    test('when a member is added, made admin and removed', async () => {
        const session = Session.fromJsObject({ user: null, permissions: ['COMMITTEE_ADMIN'], memberships: [] })
        const { groupId } = await committeeOperations.create({
            data: { name: `Innloggingskomité ${++counter}`, shortName: `innlogging-${counter}` },
            session,
        })
        const user = await createUser()
        const params = { groupId }
        const membershipsAfter = async (change: () => Promise<unknown>) => {
            const cookie = await logIn(user.id)
            await change()
            return (await requestWith(cookie))?.memberships
                .filter(membership => membership.groupId === groupId && membership.active)
                .map(membership => membership.admin)
        }

        expect(await membershipsAfter(() =>
            committeeOperations.addMembers({ params, data: { userIds: [user.id] }, session }))).toEqual([false])
        expect(await membershipsAfter(() =>
            committeeOperations.setMemberAdmin({ params, data: { userId: user.id, admin: true }, session }))).toEqual([true])
        expect(await membershipsAfter(() =>
            committeeOperations.removeMembers({ params, data: { userIds: [user.id] }, session }))).toEqual([])
    })

    test('when a permission is given to a group of the user and taken from it', async () => {
        const { groupId } = await manualGroupOperations.create({
            data: { name: `Innloggingsgruppe ${++counter}`, shortName: `innlogging-${counter}` },
            session: Session.fromJsObject({ user: null, permissions: ['MANUAL_GROUP_ADMIN'], memberships: [] }),
        })
        const user = await createUser()
        const { order } = await prisma.group.findUniqueOrThrow({ where: { id: groupId } })
        await prisma.membership.create({ data: { groupId, userId: user.id, order, admin: false, active: true } })
        const params = { groupId, permission: 'DOTS_ADMIN' } as const

        for (const value of [true, false]) {
            const cookie = await logIn(user.id)
            await permissionOperations.updateGroupPermission.internalCall({ params, data: { value } })
            expect((await requestWith(cookie))?.permissions.includes('DOTS_ADMIN')).toBe(value)
        }
    })

    test('when the default permissions change, for users and company users alike', async () => {
        const cookies = [await logIn((await createUser()).id), await logInCompanyUser((await createCompanyUser()).id)]
        const defaults = (await prisma.defaultPermission.findMany()).map(({ permission }) => permission)
        const holdIt = async () => (await Promise.all(cookies.map(requestWith)))
            .map(token => token?.permissions.includes('CABIN_USE'))
        expect(await holdIt()).toEqual([false, false])

        const update = (permissions: Permission[]) =>
            permissionOperations.updateDefaultPermissions.internalCall({ data: { permissions } })
        await update([...defaults, 'CABIN_USE'])
        expect(await holdIt()).toEqual([true, true])
        await update(defaults)
        expect(await holdIt()).toEqual([false, false])
    })

    const { update, updateProfile, updateTheme, updateLanguage, connectStudentCard, disconnectStudentCard } = userOperations
    type Written = Pick<User, 'id' | 'username'>
    test.each([
        ['the name', { firstname: 'Kristin' }, ({ id }: Written) =>
            update.internalCall({ params: { id }, data: { firstname: 'Kristin' } })],
        ['the profile', { allergies: 'Nøtter' }, ({ username }: Written) =>
            updateProfile.internalCall({ params: { username }, data: { allergies: 'Nøtter' } })],
        ['the theme', { theme: 'LUXURY' }, ({ username }: Written) =>
            updateTheme.internalCall({ params: { username }, data: { theme: 'LUXURY' } })],
        ['the language', { language: 'en' }, ({ username }: Written) =>
            updateLanguage.internalCall({ params: { username }, data: { language: 'en' } })],
        ['a student card', { studentCard: 'NTNU123456' }, ({ id }: Written) =>
            connectStudentCard.internalCall({ params: { id }, data: { studentCard: 'NTNU123456' } })],
        ['no student card', { studentCard: null }, ({ id }: Written) =>
            disconnectStudentCard.internalCall({ params: { id } })],
    ])('when the user row is written with %s', async (_, written, write) => {
        const user = await createUser()
        await prisma.user.update({ where: { id: user.id }, data: { studentCard: `NTNU-${user.id}` } })
        const cookie = await logIn(user.id)
        expect((await requestWith(cookie))?.user).not.toMatchObject(written)
        await write(user)
        expect((await requestWith(cookie))?.user).toMatchObject(written)
    })

    test('when a company user is renamed', async () => {
        const { id } = await createCompanyUser()
        const cookie = await logInCompanyUser(id)
        await companyUserOperations.update.internalCall({
            params: { id },
            data: { firstname: 'Kristin', lastname: 'Nordmann' },
        })
        expect(await requestWith(cookie)).toMatchObject({ companyUser: { firstname: 'Kristin' } })
    })

    test('when a company user has verified a new email', async () => {
        const { id } = await createCompanyUser()
        const cookie = await logInCompanyUser(id)
        const email = 'innlogging-ny-epost@example.com'
        recordSentMail()
        await companyUserAuthOperations.accountFlows.verifyEmail({
            params: { token: generateVerifyEmailJWT('companyverifyemail', id, email, 60 * 60) },
            session: Session.empty(),
        })
        expect(await requestWith(cookie)).toMatchObject({ companyUser: { id, email } })
    })

    test('when the company of a company user is renamed', async () => {
        const cookie = await logInCompanyUser((await createCompanyUser()).id)
        await companyOperations.updateName.internalCall({ params: { id: companyId }, data: { name: 'Nytt navn AS' } })
        expect(await requestWith(cookie)).toMatchObject({ companyUser: { company: { name: 'Nytt navn AS' } } })
    })

    test('under the same login session, and not when nothing has changed', async () => {
        const { id } = await createUser()
        const token = await sessionTokenOf(id, 'credentials')
        const cookie = await cookieOf(token)
        // Written past the operations, so nothing says the session is stale.
        await prisma.user.update({ where: { id }, data: { firstname: 'Kristin' } })
        expect((await requestWith(cookie))?.user?.firstname).toBe(token.user?.firstname)

        const old = await cookieOf({ ...token, permissionsReadAt: Date.now() - 6 * 60 * 1000 })
        expect(await requestWith(old)).toMatchObject({ sid: token.sid, user: { firstname: 'Kristin' } })
    })
})

describe('the session of a company user', () => {
    test('ends when their role is changed, and is refused while they are deactivated', async () => {
        const { id } = await createCompanyUser()
        const updateRole = (data: { admin: boolean, active: boolean }) =>
            companyUserOperations.updateRole.internalCall({ params: { id }, data })
        const beforeRole = await logInCompanyUser(id)
        await updateRole({ admin: true, active: true })
        expect(await requestWith(beforeRole)).toBeNull()

        const cookie = await logInCompanyUser(id)
        expect(await requestWith(cookie)).toMatchObject({ companyUser: { id, admin: true } })
        await prisma.companyUser.update({ where: { id }, data: { active: false } })
        expect(await requestWith(cookie)).toBeNull()
    })

    test('is refused when they have no password, and when they are removed', async () => {
        const [withoutPassword, removed] = [await createCompanyUser(), await createCompanyUser()]
        const cookies = [await logInCompanyUser(withoutPassword.id), await logInCompanyUser(removed.id)]
        await prisma.companyUser.update({
            where: { id: withoutPassword.id },
            data: { credentials: { delete: true } },
        })
        await companyUserOperations.destroy.internalCall({ params: { id: removed.id } })
        expect(await Promise.all(cookies.map(requestWith))).toEqual([null, null])
    })
})

describe('the end of a login session', () => {
    const runsOutIn = async (sid: string, milliseconds: number) => {
        await prisma.loginSession.update({ where: { id: sid }, data: { expiresAt: new Date(Date.now() + milliseconds) } })
    }
    const endOf = async (sid: string) =>
        (await prisma.loginSession.findUniqueOrThrow({ where: { id: sid } })).expiresAt.getTime()

    test('moves forward when it is used, once a day at most, so it outlasts the cookie', async () => {
        const token = await sessionTokenOf((await createUser()).id, 'credentials')
        const cookie = await cookieOf(token)

        const withinTheDay = loginSessionLifetime - loginSessionExtendedEvery + 60 * 1000
        await runsOutIn(token.sid, withinTheDay)
        const unmoved = await endOf(token.sid)
        await requestWith(cookie)
        expect(await endOf(token.sid)).toBe(unmoved)

        await runsOutIn(token.sid, 60 * 1000)
        const before = Date.now()
        await requestWith(cookie)
        expect(await endOf(token.sid)).toBeGreaterThanOrEqual(before + loginSessionLifetime)
        expect(withinTheDay).toBeGreaterThan(sessionMaxAge)
    })

    test('refuses its token, and the worker removes it and no other', async () => {
        const userId = (await createUser()).id
        const [out, standing] = [await sessionTokenOf(userId, 'credentials'), await sessionTokenOf(userId, 'credentials')]
        await runsOutIn(out.sid, -1000)
        expect(await requestWith(await cookieOf(out))).toBeNull()

        await workers.loginSessions.tick()

        expect(await prisma.loginSession.findMany({ where: { userId }, select: { id: true } }))
            .toEqual([{ id: standing.sid }])
    })
})
