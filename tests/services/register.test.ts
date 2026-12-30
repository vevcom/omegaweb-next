import { Session } from '@/auth/session/Session'
import { userOperations } from '@/services/users/operations'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'
import { specialNotificationChannelOperations } from '@/services/notifications/channels/special/operations'
import { ServiceError } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { describe, expect, jest, test } from '@jest/globals'

async function createUnregisteredUser(username: string, emailVerified: string | null) {
    const user = await userOperations.create.internalCall({
        data: {
            email: `${username}@example.com`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified,
        },
    })

    return {
        user,
        session: Session.fromJsObject({ user, permissions: [], memberships: [] }),
    }
}

const registrationData = {
    password: 'EtVeldigLangtPassord1',
    confirmPassword: 'EtVeldigLangtPassord1',
    acceptedTerms: true,
}

describe('register', () => {
    test('refuses a user whose email is not verified', async () => {
        const { user, session } = await createUnregisteredUser('registerunverified', null)

        await expect(userOperations.register({
            params: { id: user.id },
            data: registrationData,
            session,
        })).rejects.toMatchObject({ errorCode: 'DISSALLOWED' })

        const stored = await prisma.user.findUniqueOrThrow({
            where: { id: user.id },
            select: { acceptedTerms: true, credentials: true },
        })
        expect(stored.acceptedTerms).toBeNull()
        expect(stored.credentials).toBeNull()
    })

    test('registers a user whose email is verified', async () => {
        const { user, session } = await createUnregisteredUser('registerverified', new Date().toISOString())

        await userOperations.register({
            params: { id: user.id },
            data: registrationData,
            session,
        })

        const stored = await prisma.user.findUniqueOrThrow({
            where: { id: user.id },
            select: { acceptedTerms: true },
        })
        expect(stored.acceptedTerms).not.toBeNull()
    })

    test('stores nothing of the phone number and the relationship status for one who leaves them empty', async () => {
        const { user, session } = await createUnregisteredUser('registerempty', new Date().toISOString())
        const before = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })

        await userOperations.register({
            params: { id: user.id },
            data: { ...registrationData, mobile: '', relationshipStatus: 'NOT_SPECIFIED' },
            session,
        })

        expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toEqual({
            ...before,
            acceptedTerms: expect.any(Date),
            updatedAt: expect.any(Date),
        })
    })

    test.each([
        { username: 'registermobile', given: { mobile: '+4712345678' }, stored: { mobile: '+4712345678' } },
        { username: 'registerspaces', given: { mobile: '123 45 678' }, stored: { mobile: '12345678' } },
        { username: 'registernbsp', given: { mobile: '+47\u00a0123\u00a045 678 ' }, stored: { mobile: '+4712345678' } },
        { username: 'registerstatus', given: { relationshipStatus: 'TAKEN' }, stored: { relationshipStatus: 'TAKEN' } },
    ] as const)('stores what is given as the profile\'s settings do: $given', async ({ username, given, stored }) => {
        const { user, session } = await createUnregisteredUser(username, new Date().toISOString())
        const other = await createUnregisteredUser(`${username}settings`, new Date().toISOString())
        const saidOf = (id: number) => prisma.user.findUniqueOrThrow({
            where: { id },
            select: { mobile: true, relationshipStatus: true, relationshipStatusText: true },
        })

        await userOperations.register({ params: { id: user.id }, data: { ...registrationData, ...given }, session })
        await userOperations.updateProfile({
            params: { username: other.user.username },
            data: given,
            session: other.session,
        })

        const registered = await saidOf(user.id)
        expect(registered).toMatchObject(stored)
        expect(registered).toEqual(await saidOf(other.user.id))
    })

    test('removes a stored phone number that is emptied', async () => {
        const { user, session } = await createUnregisteredUser('registeremptied', new Date().toISOString())
        await prisma.user.update({ where: { id: user.id }, data: { mobile: '12345678' } })

        await userOperations.register({ params: { id: user.id }, data: { ...registrationData, mobile: '' }, session })

        expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).mobile).toBeNull()
    })

    test('keeps the stored values the form does not ask for', async () => {
        const { user, session } = await createUnregisteredUser('registerkeeps', new Date().toISOString())
        const values = { mobile: '12345678', relationshipStatus: 'SINGLE' } as const
        await prisma.user.update({ where: { id: user.id }, data: values })

        await userOperations.register({ params: { id: user.id }, data: registrationData, session })

        expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject(values)
    })

    test('rolls back everything when a later step fails, so the user can try again', async () => {
        const { user, session } = await createUnregisteredUser('registerrollback', new Date().toISOString())

        const writeUserLevel = jest.spyOn(omegaMembershipGroupOperations.internal.writeUserLevel, 'internalCall')
            .mockRejectedValueOnce(new ServiceError('SERVER ERROR', 'level step failed'))
        await expect(userOperations.register({
            params: { id: user.id },
            data: registrationData,
            session,
        })).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        writeUserLevel.mockRestore()

        const rolledBack = await prisma.user.findUniqueOrThrow({
            where: { id: user.id },
            select: { acceptedTerms: true, credentials: true, notificationSubscriptions: true },
        })
        expect(rolledBack.acceptedTerms).toBeNull()
        expect(rolledBack.credentials).toBeNull()
        expect(rolledBack.notificationSubscriptions).toEqual([])

        await userOperations.register({
            params: { id: user.id },
            data: registrationData,
            session,
        })

        const registered = await prisma.user.findUniqueOrThrow({
            where: { id: user.id },
            select: { acceptedTerms: true },
        })
        expect(registered.acceptedTerms).not.toBeNull()
    })

    test('subscribes to no channel, so a new user hears nothing until they turn a channel on', async () => {
        const { user, session } = await createUnregisteredUser('registernosubscriptions', new Date().toISOString())
        expect((await specialNotificationChannelOperations.readMany.internalCall({})).length).toBeGreaterThan(0)

        await userOperations.register({
            params: { id: user.id },
            data: registrationData,
            session,
        })

        expect(await prisma.notificationSubscription.findMany({ where: { userId: user.id } })).toEqual([])
    })

    test('keeps a subscription the user already has, as one whose accepted terms were reset does', async () => {
        const { user, session } = await createUnregisteredUser('registerkeepssubscription', new Date().toISOString())
        const channel = (await specialNotificationChannelOperations.readMany.internalCall({}))[0]
        await prisma.notificationSubscription.create({
            data: {
                user: { connect: { id: user.id } },
                channel: { connect: { id: channel.id } },
                methods: { create: { email: true, emailWeekly: false, push: false, feed: false } },
            },
        })

        await userOperations.register({
            params: { id: user.id },
            data: registrationData,
            session,
        })

        const subscriptions = await prisma.notificationSubscription.findMany({ where: { userId: user.id } })
        expect(subscriptions.map(subscription => subscription.channelId)).toEqual([channel.id])
    })
})
