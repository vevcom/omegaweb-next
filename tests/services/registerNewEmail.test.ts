import { Session } from '@/auth/session/Session'
import { hashAndEncryptPassword } from '@/auth/passwordHash'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { userOperations } from '@/services/users/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { recordSentMail } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'

// Mail is not actually sent under jest (see mailHandler), so a verification mail shows up only as
// `verified: false` with the email left unchanged.

const password = 'riktig-passord-123'
let userCounter = 0

async function createUser({
    withPassword,
    registered = withPassword,
    feideDomain = 'stud.ntnu.no',
    emailIsFeideEmail = false,
}: {
    withPassword: boolean,
    registered?: boolean,
    feideDomain?: string,
    emailIsFeideEmail?: boolean,
}) {
    const username = `ny-epost-${++userCounter}`
    const feideEmail = `feide-${username}@${feideDomain}`
    const email = emailIsFeideEmail ? feideEmail : `${username}@example.com`
    const user = await prisma.user.create({
        data: {
            username,
            email,
            emailVerified: emailIsFeideEmail ? null : new Date(),
            acceptedTerms: registered ? new Date() : null,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            feideAccount: { create: {
                id: `feide-sub-${username}`,
                email: feideEmail,
                expiresAt: new Date(),
                issuedAt: new Date(),
            } },
        },
        select: userPrivateSelection,
    })
    if (withPassword) {
        await prisma.credentials.create({
            data: { userId: user.id, username, email, passwordHash: await hashAndEncryptPassword(password) },
        })
    }
    return { user, feideEmail }
}

type TestUser = Awaited<ReturnType<typeof createUser>>

function changeEmail({ user, feideEmail }: TestUser, { by = user, email = feideEmail, currentPassword, permissions = [] }: {
    by?: TestUser['user'] | null,
    email?: string,
    currentPassword?: string,
    permissions?: 'USERS_ADMIN'[],
}) {
    return userOperations.registerNewEmail({
        params: { id: user.id, site: 'OMEGAWEB' },
        data: { email, currentPassword },
        session: by ? Session.fromJsObject({ memberships: [], permissions, user: by }) : Session.empty(),
    })
}

async function emailOf({ user }: TestUser) {
    return (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).email
}

describe('changing the email of a user', () => {
    test('is for the user themself and a users admin, not another user or a visitor', async () => {
        const testUser = await createUser({ withPassword: true })
        const other = await createUser({ withPassword: true })

        await expect(changeEmail(testUser, { by: other.user, currentPassword: password }))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(changeEmail(testUser, { by: null, currentPassword: password }))
            .rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect(await emailOf(testUser)).toBe(testUser.user.email)

        expect(await changeEmail(testUser, { currentPassword: password }))
            .toEqual({ verified: true, email: testUser.feideEmail })
        expect(await changeEmail(other, { by: testUser.user, permissions: ['USERS_ADMIN'], currentPassword: password }))
            .toEqual({ verified: true, email: other.feideEmail })
        expect(await emailOf(other)).toBe(other.feideEmail)
    })

    test('takes the current password once the user has one', async () => {
        const testUser = await createUser({ withPassword: true })

        await expect(changeEmail(testUser, {})).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        await expect(changeEmail(testUser, { currentPassword: 'feil-passord-123' }))
            .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await emailOf(testUser)).toBe(testUser.user.email)

        expect(await changeEmail(testUser, { currentPassword: password }))
            .toEqual({ verified: true, email: testUser.feideEmail })
        expect(await emailOf(testUser)).toBe(testUser.feideEmail)
    })

    test('takes the password of the user from USERS_ADMIN too', async () => {
        const testUser = await createUser({ withPassword: true })
        const admin = await createUser({ withPassword: true })
        await expect(changeEmail(testUser, { by: admin.user, permissions: ['USERS_ADMIN'] }))
            .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await emailOf(testUser)).toBe(testUser.user.email)

        const signingUp = await createUser({ withPassword: false })
        expect(await changeEmail(signingUp, { by: admin.user, permissions: ['USERS_ADMIN'] }))
            .toEqual({ verified: true, email: signingUp.feideEmail })
    })

    test('needs no password from a user still signing up', async () => {
        const testUser = await createUser({ withPassword: false })
        expect(await changeEmail(testUser, {})).toEqual({ verified: true, email: testUser.feideEmail })
    })

    test('needs no password from a user with one who has not finished registering', async () => {
        const testUser = await createUser({ withPassword: true, registered: false })
        expect(await changeEmail(testUser, {})).toEqual({ verified: true, email: testUser.feideEmail })
    })

    test('verifies the Feide email of a student, and has the sessions read the user anew', async () => {
        const testUser = await createUser({ withPassword: false })
        const userId = testUser.user.id
        await prisma.user.update({ where: { id: userId }, data: { emailVerified: null } })
        await prisma.loginSession.create({
            data: { id: `email${userId}`, userId, expiresAt: new Date(Date.now() + 60_000) },
        })

        await changeEmail(testUser, {})

        expect(await prisma.user.findUniqueOrThrow({
            where: { id: userId },
            select: { emailVerified: true, loginSessions: { select: { contentRevision: true, endedAt: true } } },
        })).toEqual({ emailVerified: expect.any(Date), loginSessions: [{ contentRevision: 1, endedAt: null }] })
    })

    test('tells the old address when the email changes', async () => {
        const testUser = await createUser({ withPassword: false })
        const sentMail = recordSentMail()

        await changeEmail(testUser, {})

        expect(sentMail).toHaveBeenCalledWith(expect.objectContaining({ to: testUser.user.email }))
    })

    test('sends no mail when keeping the Feide email the user already has', async () => {
        const testUser = await createUser({ withPassword: false, emailIsFeideEmail: true })
        const sentMail = recordSentMail()

        expect(await changeEmail(testUser, {})).toEqual({ verified: true, email: testUser.feideEmail })
        expect(sentMail).not.toHaveBeenCalled()
    })

    test('verifies a Feide email from another organisation by mail rather than trusting it', async () => {
        const testUser = await createUser({ withPassword: false, feideDomain: 'uio.no' })

        expect(await changeEmail(testUser, {})).toEqual({ verified: false, email: testUser.feideEmail })
        expect(await emailOf(testUser)).toBe(testUser.user.email)
    })

    test('verifies a student address other than the Feide one by mail', async () => {
        const testUser = await createUser({ withPassword: false })
        const email = `annen-${testUser.user.username}@stud.ntnu.no`

        expect(await changeEmail(testUser, { email })).toEqual({ verified: false, email })
        expect(await emailOf(testUser)).toBe(testUser.user.email)
    })

    test('lowercases and trims the email', () => {
        expect(userOperations.registerNewEmail.dataSchema?.parse({ email: '  Ny.Epost@Example.COM ' }).email)
            .toBe('ny.epost@example.com')
    })
})
