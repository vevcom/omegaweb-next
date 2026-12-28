import { Session } from '@/auth/session/Session'
import { ParseError, Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { userOperations } from '@/services/users/operations'
import { dotOperations } from '@/services/dots/operations'
import { decryptAndComparePassword } from '@/auth/passwordHash'
import { recordSentMail } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'
import type { Page } from '@/lib/paging/types'

const PASSWORD = 'et-godt-passord-123'
const DAY = 24 * 60 * 60 * 1000

// Minimal valid PNG (1x1 red pixel)
const pngBuffer = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
    0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0x99, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
    0x00, 0x03, 0x01, 0x01, 0x00, 0x9c, 0xe3, 0xbf, 0x59, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
    0x44, 0xae, 0x42, 0x60, 0x82
])

/** A user invited with a verified email, who has not registered yet. */
async function createInvitedUser(username: string) {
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

const sessionOf = (user: Awaited<ReturnType<typeof createInvitedUser>>) =>
    Session.fromJsObject({ user, permissions: [], memberships: [] })

async function usersAdminSession(username: string) {
    const admin = await createInvitedUser(username)
    return Session.fromJsObject({ user: admin, permissions: ['USERS_ADMIN'], memberships: [] })
}

const registrationData = (password = PASSWORD, confirmPassword = password) => ({
    allergies: 'Ingen',
    password,
    confirmPassword,
    sex: 'OTHER' as const,
    imageConsent: true,
    acceptedTerms: true,
})

async function passwordMatches(userId: number, password: string) {
    const credentials = await prisma.credentials.findUnique({ where: { userId } })
    return credentials !== null && await decryptAndComparePassword(password, credentials.passwordHash)
}

async function isRegistered(userId: number) {
    const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { acceptedTerms: true, credentials: { select: { userId: true } } },
    })
    return user.acceptedTerms !== null || user.credentials !== null
}

describe('register', () => {
    test('accepts the terms, stores the details and sets the password', async () => {
        const user = await createInvitedUser('registerone')

        const registered = await userOperations.register({
            params: { id: user.id },
            data: registrationData(),
            session: sessionOf(user),
        })

        expect(registered.acceptedTerms).toBeInstanceOf(Date)
        expect(registered).toMatchObject({ allergies: 'Ingen', sex: 'OTHER', imageConsent: true })
        expect(await passwordMatches(user.id, PASSWORD)).toBe(true)
    })

    test('the password is not stored in plain text', async () => {
        const user = await createInvitedUser('registertwo')

        await userOperations.register({
            params: { id: user.id },
            data: registrationData(),
            session: sessionOf(user),
        })

        const credentials = await prisma.credentials.findUniqueOrThrow({ where: { userId: user.id } })
        expect(credentials.passwordHash).not.toContain(PASSWORD)
    })

    test('a user can only register once', async () => {
        const user = await createInvitedUser('registerthree')

        await userOperations.register({
            params: { id: user.id },
            data: registrationData(),
            session: sessionOf(user),
        })

        await expect(userOperations.register({
            params: { id: user.id },
            data: registrationData('et-annet-passord-123'),
            session: sessionOf(user),
        })).rejects.toThrow(new Smorekopp('DUPLICATE'))

        expect(await passwordMatches(user.id, PASSWORD)).toBe(true)
    })

    test('a user cannot register someone else', async () => {
        const user = await createInvitedUser('registerfour')
        const other = await createInvitedUser('registerfourother')

        await expect(userOperations.register({
            params: { id: user.id },
            data: registrationData(),
            session: sessionOf(other),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        await expect(userOperations.register({
            params: { id: user.id },
            data: registrationData(),
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        expect(await isRegistered(user.id)).toBe(false)
    })

    test('the passwords must match, and the terms must be accepted', async () => {
        const user = await createInvitedUser('registerfive')

        await expect(userOperations.register({
            params: { id: user.id },
            data: registrationData(PASSWORD, 'et-annet-passord-123'),
            session: sessionOf(user),
        })).rejects.toThrow(ParseError)

        await expect(userOperations.register({
            params: { id: user.id },
            data: { ...registrationData(), acceptedTerms: false },
            session: sessionOf(user),
        })).rejects.toThrow(ParseError)

        await expect(userOperations.register({
            params: { id: user.id },
            data: registrationData('kort'),
            session: sessionOf(user),
        })).rejects.toThrow(ParseError)

        expect(await isRegistered(user.id)).toBe(false)
    })
})

describe('updatePassword', () => {
    async function createRegisteredUser(username: string) {
        const user = await createInvitedUser(username)
        await userOperations.register({
            params: { id: user.id },
            data: registrationData(),
            session: sessionOf(user),
        })
        return user
    }

    const newPassword = 'et-nytt-passord-456'

    test('a user can change their own password', async () => {
        const user = await createRegisteredUser('passwordone')
        const before = await prisma.credentials.findUniqueOrThrow({ where: { userId: user.id } })

        await userOperations.updatePassword({
            params: { id: user.id },
            data: { password: newPassword, confirmPassword: newPassword },
            session: sessionOf(user),
        })

        expect(await passwordMatches(user.id, newPassword)).toBe(true)
        expect(await passwordMatches(user.id, PASSWORD)).toBe(false)

        // Outstanding reset password tokens are checked against this.
        const after = await prisma.credentials.findUniqueOrThrow({ where: { userId: user.id } })
        expect(after.credentialsUpdatedAt.getTime()).toBeGreaterThan(before.credentialsUpdatedAt.getTime())
    })

    test('a user cannot change the password of someone else', async () => {
        const user = await createRegisteredUser('passwordtwo')
        const other = await createInvitedUser('passwordtwoother')

        await expect(userOperations.updatePassword({
            params: { id: user.id },
            data: { password: newPassword, confirmPassword: newPassword },
            session: sessionOf(other),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        await expect(userOperations.updatePassword({
            params: { id: user.id },
            data: { password: newPassword, confirmPassword: newPassword },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        expect(await passwordMatches(user.id, PASSWORD)).toBe(true)
    })

    test('the new password must be long enough and typed the same twice', async () => {
        const user = await createRegisteredUser('passwordthree')

        await expect(userOperations.updatePassword({
            params: { id: user.id },
            data: { password: newPassword, confirmPassword: 'et-annet-passord-789' },
            session: sessionOf(user),
        })).rejects.toThrow(ParseError)

        await expect(userOperations.updatePassword({
            params: { id: user.id },
            data: { password: 'kort', confirmPassword: 'kort' },
            session: sessionOf(user),
        })).rejects.toThrow(ParseError)

        expect(await passwordMatches(user.id, PASSWORD)).toBe(true)
    })
})

describe('updateTheme', () => {
    test('stores the theme on the user, and only the user themself sets it', async () => {
        const user = await createInvitedUser('themeone')
        const other = await createInvitedUser('themetwo')

        await userOperations.updateTheme({
            params: { username: user.username },
            data: { theme: 'SOLARIZED' },
            session: sessionOf(user),
        })
        await expect(userOperations.updateTheme({
            params: { username: other.username },
            data: { theme: 'SOLARIZED' },
            session: sessionOf(user),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).theme).toBe('SOLARIZED')
        expect((await prisma.user.findUniqueOrThrow({ where: { id: other.id } })).theme).toBe('STANDARD')
    })

    test('requires a logged in user and a theme that exists', async () => {
        const user = await createInvitedUser('themethree')

        await expect(userOperations.updateTheme({
            params: { username: user.username },
            data: { theme: 'SOLARIZED' },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        await expect(userOperations.updateTheme({
            params: { username: user.username },
            // @ts-expect-error -- deliberately invalid theme, to test that the operation rejects it
            data: { theme: 'NOT_A_THEME' },
            session: sessionOf(user),
        })).rejects.toThrow(ParseError)

        expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).theme).toBe('STANDARD')
    })
})

describe('archive, unarchive and destroy', () => {
    test('a user archives their own account, a users admin anyone, and nobody else', async () => {
        const user = await createInvitedUser('archiveself')
        const other = await createInvitedUser('archiveother')
        const member = await createInvitedUser('archivemember')

        await expect(userOperations.archive({
            params: { id: other.id },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        await expect(userOperations.archive({
            params: { id: other.id },
            session: sessionOf(member),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(await isArchived(other.id)).toBe(false)

        await userOperations.archive({ params: { id: user.id }, session: sessionOf(user) })
        await userOperations.archive({ params: { id: other.id }, session: await usersAdminSession('archiveadmin') })
        expect(await isArchived(user.id)).toBe(true)
        expect(await isArchived(other.id)).toBe(true)
    })

    test('only a users admin unarchives', async () => {
        const user = await createInvitedUser('unarchiveself')
        const member = await createInvitedUser('unarchivemember')
        await userOperations.archive.internalCall({ params: { id: user.id } })

        await expect(userOperations.unarchive({
            params: { id: user.id },
            session: sessionOf(user),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(userOperations.unarchive({
            params: { id: user.id },
            session: sessionOf(member),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(await isArchived(user.id)).toBe(true)

        await userOperations.unarchive({ params: { id: user.id }, session: await usersAdminSession('unarchiveadmin') })
        expect(await isArchived(user.id)).toBe(false)
    })

    test('only a users admin destroys', async () => {
        recordSentMail()
        const user = await createInvitedUser('destroyself')
        const member = await createInvitedUser('destroymember')
        await userOperations.requestDeletion({ params: { id: user.id }, session: sessionOf(user) })

        await expect(userOperations.destroy({
            params: { id: user.id },
            session: sessionOf(user),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(userOperations.destroy({
            params: { id: user.id },
            session: sessionOf(member),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(await prisma.user.findUnique({ where: { id: user.id } })).not.toBeNull()

        await userOperations.destroy({ params: { id: user.id }, session: await usersAdminSession('destroyadmin') })
        expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull()
    })

    async function isArchived(userId: number) {
        return (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).archived
    }
})

describe('asking for the account to be deleted', () => {
    const askedAt = (user: { id: number }, session: AnySession) =>
        userOperations.readDeletionRequest({ params: { id: user.id }, session })

    test('only the user themself asks and takes it back, and the first time asked counts', async () => {
        const user = await createInvitedUser('deletionself')
        const params = { id: user.id }
        const admin = await usersAdminSession('deletionselfadmin')

        await expect(userOperations.requestDeletion({ params, session: Session.empty() }))
            .rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        await expect(userOperations.requestDeletion({ params, session: admin }))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(await askedAt(user, sessionOf(user))).toBeNull()

        await expect(askedAt(user, admin)).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(askedAt(user, Session.empty())).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        await userOperations.requestDeletion({ params, session: sessionOf(user) })
        const first = await askedAt(user, sessionOf(user))
        expect(first).toBeInstanceOf(Date)
        await userOperations.requestDeletion({ params, session: sessionOf(user) })
        expect(await askedAt(user, sessionOf(user))).toEqual(first)

        await expect(userOperations.withdrawDeletionRequest({ params, session: admin }))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await userOperations.withdrawDeletionRequest({ params, session: sessionOf(user) })
        expect(await askedAt(user, sessionOf(user))).toBeNull()
    })

    test('a users admin alone reads who asked, the one who has waited longest first', async () => {
        const later = await createInvitedUser('deletionlater')
        const earlier = await createInvitedUser('deletionearlier')
        await createInvitedUser('deletionnever')
        await prisma.user.update({ where: { id: later.id }, data: { deletionRequestedAt: new Date('2026-02-02') } })
        await prisma.user.update({ where: { id: earlier.id }, data: { deletionRequestedAt: new Date('2026-01-01') } })

        await expect(userOperations.readDeletionRequests({ session: sessionOf(later) }))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        const waiting = await userOperations.readDeletionRequests({ session: await usersAdminSession('deletionreader') })
        expect(waiting.map(({ username }) => username).filter(username => username.startsWith('deletion')))
            .toEqual(['deletionearlier', 'deletionlater'])
        expect(waiting.find(({ username }) => username === 'deletionlater')).toMatchObject({ balance: 0 })
    })

    test('the user is deleted also when the mail that says so fails', async () => {
        recordSentMail().mockRejectedValue(new Error('No mail server'))
        const user = await createInvitedUser('deletionnomail')
        await userOperations.requestDeletion({ params: { id: user.id }, session: sessionOf(user) })
        await userOperations.destroy.internalCall({ params: { id: user.id } })
        expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull()
    })

    test('one with a stay at the cabin ahead is not deleted, also when it is booked at the same moment', async () => {
        const user = await createInvitedUser('deletioncabin')
        await userOperations.requestDeletion({ params: { id: user.id }, session: sessionOf(user) })
        const booked = await prisma.$transaction(async tx => {
            const { id } = await tx.booking.create({
                data: {
                    type: 'CABIN',
                    start: new Date(Date.now() + 7 * DAY),
                    end: new Date(Date.now() + 9 * DAY),
                    userId: user.id,
                    numberOfMembers: 1,
                    numberOfNonMembers: 0,
                    secret: 'deletioncabin',
                },
            })
            // Started before the booking is committed, so what it reads without waiting has no booking.
            const deletion = userOperations.destroy.internalCall({ params: { id: user.id } })
                .catch((error: unknown) => error)
            await new Promise(resolve => setTimeout(resolve, 200))
            return { id, deletion }
        }).then(async ({ id, deletion }) => ({ id, answer: await deletion }))

        expect(booked.answer).toEqual(new Smorekopp('BAD PARAMETERS'))
        expect(await prisma.booking.findUniqueOrThrow({ where: { id: booked.id } })).toMatchObject({ userId: user.id })
    })

    test('a notification for the user alone goes with them, and one for others too goes to those', async () => {
        recordSentMail()
        const user = await createInvitedUser('deletiontarget')
        const other = await createInvitedUser('deletiontargetother')
        const { id: channelId } = await prisma.notificationChannel.findFirstOrThrow()
        const notify = (...ids: number[]) => prisma.notification.create({
            data: { channelId, title: 'Hei', message: 'Hei', usersTargeted: { connect: ids.map(id => ({ id })) } },
        })
        const [alone, both, everyone] = [await notify(user.id), await notify(user.id, other.id), await notify()]

        await userOperations.requestDeletion({ params: { id: user.id }, session: sessionOf(user) })
        await userOperations.destroy.internalCall({ params: { id: user.id } })

        expect(await prisma.notification.findMany({
            where: { id: { in: [alone.id, both.id, everyone.id] } },
            select: { id: true, usersTargeted: { select: { id: true } } },
            orderBy: { id: 'asc' },
        })).toEqual([{ id: both.id, usersTargeted: [{ id: other.id }] }, { id: everyone.id, usersTargeted: [] }])
    })

    test('one who took it back is not deleted, and one who asked is told when it is done', async () => {
        const sentMail = recordSentMail()
        const user = await createInvitedUser('deletionregret')
        const params = { id: user.id }
        const given = await prisma.dot.create({
            data: { userId: user.id, accuserId: user.id, value: 1, reason: 'Kom for sent' },
        })
        await userOperations.requestDeletion({ params, session: sessionOf(user) })
        await userOperations.withdrawDeletionRequest({ params, session: sessionOf(user) })

        await expect(userOperations.destroy.internalCall({ params })).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await prisma.dot.findUnique({ where: { id: given.id } })).toEqual(given)
        expect(sentMail).not.toHaveBeenCalled()

        await userOperations.requestDeletion({ params, session: sessionOf(user) })
        await userOperations.destroy.internalCall({ params })
        expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull()
        expect(sentMail.mock.calls.map(([mail]) => mail.to)).toEqual([user.email])
    })

    test('what is about the user goes with them, and what they gave others stays without them', async () => {
        recordSentMail()
        const user = await createInvitedUser('deletionowner')
        const other = await createInvitedUser('deletionother')
        const location = await prisma.lockerLocation.create({ data: { building: 'Slettebygget', floor: 1 } })
        const locker = await prisma.locker.create({ data: { building: location.building, floor: location.floor } })
        await prisma.lockerReservation.create({ data: { lockerId: locker.id, userId: user.id } })
        await prisma.dot.create({ data: { userId: user.id, accuserId: other.id, value: 1, reason: 'Kom for sent' } })
        const given = await prisma.dot.create({
            data: { userId: other.id, accuserId: user.id, value: 1, reason: 'Møtte ikke opp' },
        })
        const quote = await prisma.omegaQuote.create({
            data: { quote: 'Et sitat', author: 'Noen', userPosterId: user.id },
        })
        const bulshit = await prisma.bulshit.create({ data: { quote: 'noe skjer', bulshitPosterId: user.id } })
        const booking = await prisma.booking.create({
            data: {
                type: 'CABIN',
                start: new Date('2026-01-01'),
                end: new Date('2026-01-02'),
                userId: user.id,
                numberOfMembers: 1,
                numberOfNonMembers: 0,
                tenantNotes: 'Jeg kommer sent',
                notes: 'Betalte kontant',
                secret: 'deletionowner',
            },
        })
        const picture = await userOperations.updateProfileImage({
            params: { username: user.username },
            data: { imageFile: new File([pngBuffer], 'bilde.png', { type: 'image/png' }) },
            session: sessionOf(user),
        })

        await userOperations.requestDeletion({ params: { id: user.id }, session: sessionOf(user) })
        await userOperations.destroy.internalCall({ params: { id: user.id } })

        expect(await prisma.image.findUnique({ where: { id: picture.id } })).toBeNull()
        expect(await prisma.lockerReservation.count({ where: { lockerId: locker.id } })).toBe(0)
        expect(await prisma.dot.count({ where: { accuserId: other.id } })).toBe(0)
        expect(await prisma.dot.findUniqueOrThrow({ where: { id: given.id } }))
            .toMatchObject({ userId: other.id, accuserId: null })
        expect(await dotOperations.readForUser.internalCall({ params: { userId: other.id, onlyActive: false } }))
            .toMatchObject([{ id: given.id, accuser: null }])
        expect(await prisma.omegaQuote.findUniqueOrThrow({ where: { id: quote.id } }))
            .toMatchObject({ quote: 'Et sitat', userPosterId: null })
        expect(await prisma.bulshit.findUniqueOrThrow({ where: { id: bulshit.id } }))
            .toMatchObject({ quote: 'noe skjer', bulshitPosterId: null })
        expect(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }))
            .toMatchObject({ userId: null, tenantNotes: '', notes: 'Betalte kontant' })
    })
})

describe('the profile picture', () => {
    const setPicture = (username: string, session: AnySession) => userOperations.updateProfileImage({
        params: { username },
        data: { imageFile: new File([pngBuffer], 'bilde.png', { type: 'image/png' }) },
        session,
    })

    const pictureOf = async (userId: number) => (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).imageId

    test('a user sets their own, a users admin anyone\'s, and nobody else', async () => {
        const user = await createInvitedUser('pictureself')
        const other = await createInvitedUser('pictureother')
        const member = await createInvitedUser('picturemember')

        await expect(setPicture(other.username, Session.empty())).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        await expect(setPicture(other.username, sessionOf(member))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(await pictureOf(other.id)).toBeNull()

        const own = await setPicture(user.username, sessionOf(user))
        const othersByAdmin = await setPicture(other.username, await usersAdminSession('pictureadmin'))
        expect(await pictureOf(user.id)).toBe(own.id)
        expect(await pictureOf(other.id)).toBe(othersByAdmin.id)
    })

    test('only a users admin looks through the profile pictures', async () => {
        const member = await createInvitedUser('picturelooker')

        await expect(userOperations.imageCollection.readCollection({
            session: sessionOf(member),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(userOperations.imageCollection.readPageOfImagesInCollection({
            params: { paging: { page: { pageSize: 10, page: 0, cursor: null } } },
            session: sessionOf(member),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        const admin = await usersAdminSession('picturecurator')
        expect(await userOperations.imageCollection.readCollection({ session: admin }))
            .toMatchObject({ special: 'PROFILEIMAGES' })
        await expect(userOperations.imageCollection.readPageOfImagesInCollection({
            params: { paging: { page: { pageSize: 10, page: 0, cursor: null } } },
            session: admin,
        })).resolves.toBeInstanceOf(Array)
    })
})

describe('the user list\'s pages', () => {
    const startOfList: Page<number, { id: number }> = { pageSize: 10, page: 0, cursor: null }
    const firstPage = { paging: { page: startOfList, details: { partOfName: '', groups: [] } } }

    async function sessionWith(username: string, permissions: Permission[]) {
        const user = await createInvitedUser(username)
        return Session.fromJsObject({ user, permissions, memberships: [] })
    }

    test('the active students are read with USERS_USE', async () => {
        await expect(userOperations.readPage({ params: firstPage, session: Session.empty() }))
            .rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        await expect(userOperations.readPage({ params: firstPage, session: await sessionWith('pagesmember', []) }))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(userOperations.readPage({ params: firstPage, session: await sessionWith('pagesuser', ['USERS_USE']) }))
            .resolves.toBeInstanceOf(Array)
    })

    test('everyone not archived is read by a users admin alone', async () => {
        await expect(userOperations.readUnarchivedPage({
            params: firstPage,
            session: await sessionWith('unarchiveduser', ['USERS_USE']),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(userOperations.readUnarchivedPage({
            params: firstPage,
            session: await usersAdminSession('unarchivedadmin'),
        })).resolves.toBeInstanceOf(Array)
    })

    test('the archived are read by a users admin alone', async () => {
        await expect(userOperations.readArchivedPage({
            params: firstPage,
            session: await sessionWith('archiveduser', ['USERS_USE']),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(userOperations.readArchivedPage({
            params: firstPage,
            session: await usersAdminSession('archivedadmin'),
        })).resolves.toBeInstanceOf(Array)
    })
})

describe('readUnarchivedPage', () => {
    const firstPage = { pageSize: 10, page: 0, cursor: null } as const

    const usernamesFound = async (partOfName: string) => (await userOperations.readUnarchivedPage.internalCall({
        params: { paging: { page: firstPage, details: { partOfName, groups: [] } } },
    })).map(user => user.username)

    test('every word of the search matches some part of the name', async () => {
        await userOperations.create.internalCall({
            data: {
                username: 'searchmiddlename',
                email: 'searchmiddlename@omega.ntnu.no',
                firstname: 'Martin Percy',
                lastname: 'Armstrong',
            },
        })

        expect(await usernamesFound('Martin Armstrong')).toContain('searchmiddlename')
        expect(await usernamesFound('armstrong percy')).toContain('searchmiddlename')
        expect(await usernamesFound('  Martin   Armstrong ')).toContain('searchmiddlename')
        expect(await usernamesFound('Martin Aldrin')).not.toContain('searchmiddlename')
    })
})
