import { Session } from '@/auth/session/Session'
import { ParseError, Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { userOperations } from '@/services/users/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { expectNotFound } from 'tests/expectNotFound'
import { decryptAndComparePassword } from '@/auth/passwordHash'
import { describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { ClassLevel, OmegaMembershipLevel, Permission, Prisma } from '@/prisma-generated-pn-types'
import type { Page } from '@/lib/paging/types'
import type { UserCursor, UserDetails } from '@/services/users/types'

const PASSWORD = 'et-godt-passord-123'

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

describe('the sessions of a user whose account changes', () => {
    const MISSING = 999_999_999
    const newPassword = { password: 'et-nytt-passord-456', confirmPassword: 'et-nytt-passord-456' }
    const sessionsOf = (userId: number) => prisma.loginSession.findMany({ where: { userId }, orderBy: { id: 'asc' } })

    async function createLoggedInUser(username: string) {
        const user = await createInvitedUser(username)
        await prisma.loginSession.createMany({
            data: [{ endedAt: null }, { endedAt: new Date(0) }].map(({ endedAt }, index) => (
                { id: `${username}${index}`, userId: user.id, expiresAt: new Date(Date.now() + 60_000), endedAt }
            )),
        })
        return user
    }

    test.each([
        ['card', (id: number) => userOperations.connectStudentCard.internalCall({
            params: { id }, data: { studentCard: `card${id}` },
        })],
        ['nocard', (id: number) => userOperations.disconnectStudentCard.internalCall({ params: { id } })],
        ['details', (id: number) => userOperations.update.internalCall({ params: { id }, data: { firstname: 'Ny' } })],
        ['name', (id: number) => userOperations.update.internalCall({ params: { id }, data: { username: `renamed${id}` } })],
        ['nothing', (id: number) => userOperations.update.internalCall({ params: { id }, data: {} })],
    ])('are read anew, and go on: %s', async (name, change) => {
        const user = await createLoggedInUser(`stale${name}`)
        const other = await createLoggedInUser(`stale${name}other`)
        const before = await sessionsOf(user.id)

        await change(user.id)

        expect(await sessionsOf(user.id)).toEqual(
            before.map(session => ({ ...session, contentRevision: session.contentRevision + 1 }))
        )
        expect((await sessionsOf(other.id)).map(session => session.contentRevision))
            .toEqual(before.map(session => session.contentRevision))
        await expectNotFound(() => change(MISSING))
    })

    test('are read anew when the user is changed by username', async () => {
        const user = await createLoggedInUser('stalebyname')
        const params = { username: user.username }

        await userOperations.updateProfile.internalCall({ params, data: { mobile: '12345678' } })
        await userOperations.updateTheme.internalCall({ params, data: { theme: 'SOLARIZED' } })

        expect((await sessionsOf(user.id)).map(session => session.contentRevision)).toEqual([2, 2])
        await expectNotFound(
            () => userOperations.updateProfile.internalCall({ params: { username: 'nobody' }, data: {} }),
            () => userOperations.updateTheme.internalCall({ params: { username: 'nobody' }, data: { theme: 'LIGHT' } }),
        )
    })

    test('end with a new password, also a first one, and those ended before keep their time', async () => {
        const user = await createLoggedInUser('endedsessions')
        const other = await createLoggedInUser('endedsessionsother')

        await userOperations.updatePassword.internalCall({ params: { id: user.id }, data: newPassword })

        expect(await passwordMatches(user.id, newPassword.password)).toBe(true)
        const [running, ended] = await sessionsOf(user.id)
        expect(running.endedAt?.getTime()).toBeGreaterThan(Date.now() - 60_000)
        expect(ended.endedAt).toEqual(new Date(0))
        expect((await sessionsOf(other.id))[0].endedAt).toBeNull()
        await expectNotFound(
            () => userOperations.updatePassword.internalCall({ params: { id: MISSING }, data: newPassword })
        )
    })
})

test('a username, an email and a student card are one user\'s', async () => {
    const user = await createInvitedUser('takenone')
    const other = await createInvitedUser('takentwo')
    await userOperations.connectStudentCard.internalCall({ params: { id: user.id }, data: { studentCard: 'taken' } })
    const newUser = { username: 'takenthree', email: 'takenthree@omega.ntnu.no', firstname: 'Test', lastname: 'Testesen' }

    for (const take of [
        () => userOperations.create.internalCall({ data: { ...newUser, username: user.username } }),
        () => userOperations.create.internalCall({ data: { ...newUser, email: user.email } }),
        () => userOperations.update.internalCall({ params: { id: other.id }, data: { username: user.username } }),
        () => userOperations.connectStudentCard.internalCall({ params: { id: other.id }, data: { studentCard: 'taken' } }),
    ]) await expect(take()).rejects.toThrow(new Smorekopp('DUPLICATE'))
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
        const user = await createInvitedUser('destroyself')
        const member = await createInvitedUser('destroymember')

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

    test('one archived is not archived again, nor one who is not unarchived', async () => {
        const user = await createInvitedUser('archivetwice')
        const params = { id: user.id }

        await expectNotFound(() => userOperations.unarchive.internalCall({ params }))
        await userOperations.archive.internalCall({ params })
        await expectNotFound(() => userOperations.archive.internalCall({ params }))
        expect(await isArchived(user.id)).toBe(true)
    })

    test('destroying takes what is the user\'s alone, and leaves the ledger account', async () => {
        const user = await createInvitedUser('destroywhole')
        await userOperations.updatePassword.internalCall({
            params: { id: user.id },
            data: { password: PASSWORD, confirmPassword: PASSWORD },
        })
        const { bioParagraphId, ledgerAccountId, vevenMailAddress } = await prisma.user.findUniqueOrThrow({
            where: { id: user.id },
        })

        await userOperations.destroy.internalCall({ params: { id: user.id } })

        expect(await prisma.cmsParagraph.count({ where: { id: bioParagraphId } })).toBe(0)
        expect(await prisma.mailAddress.count({ where: { address: vevenMailAddress ?? undefined } })).toBe(0)
        expect(await prisma.credentials.count({ where: { userId: user.id } })).toBe(0)
        expect(await prisma.membership.count({ where: { userId: user.id } })).toBe(0)
        expect(await prisma.ledgerAccount.count({ where: { id: ledgerAccountId ?? undefined } })).toBe(1)
        await expectNotFound(() => userOperations.destroy.internalCall({ params: { id: user.id } }))
    })

    async function isArchived(userId: number) {
        return (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).archived
    }
})

describe('the profile picture', () => {
    // Minimal valid PNG (1x1 red pixel)
    const pngBuffer = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
        0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
        0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0x99, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
        0x00, 0x03, 0x01, 0x01, 0x00, 0x9c, 0xe3, 0xbf, 0x59, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
        0x44, 0xae, 0x42, 0x60, 0x82
    ])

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

    test('a new one takes the place of the one before, which is destroyed', async () => {
        const user = await createInvitedUser('picturetwice')

        const first = await setPicture(user.username, sessionOf(user))
        const second = await setPicture(user.username, sessionOf(user))

        expect(await pictureOf(user.id)).toBe(second.id)
        expect(await prisma.image.findUnique({ where: { id: first.id } })).toBeNull()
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
    const startOfList: Page<number, UserCursor> = { pageSize: 10, page: 0, cursor: null }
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

describe('whom a list covers', () => {
    const word = 'dekkes'

    /** A user in the groups, by their level, with whether the membership is still active. */
    async function createMember(
        name: string,
        { classLevel, omegaLevel, archived = false }: {
            classLevel?: [ClassLevel, boolean],
            omegaLevel?: [OmegaMembershipLevel, boolean],
            archived?: boolean,
        },
    ) {
        const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
        const groups = [
            ...(classLevel ? [{
                ...await prisma.class.findUniqueOrThrow({ where: { level: classLevel[0] }, select: { groupId: true } }),
                active: classLevel[1],
            }] : []),
            ...(omegaLevel ? [{
                ...await prisma.omegaMembershipGroup.findUniqueOrThrow({
                    where: { omegaMembershipLevel: omegaLevel[0] },
                    select: { groupId: true },
                }),
                active: omegaLevel[1],
            }] : []),
        ]
        await prisma.user.create({
            data: {
                username: `${word}${name}`,
                email: `${word}${name}@omega.ntnu.no`,
                archived,
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
                memberships: { create: groups.map(group => ({ ...group, order, admin: false })) },
            },
        })
    }

    test('active omega students are in a class and admitted, both at present', async () => {
        await createMember('soelle', { classLevel: ['ONE', true], omegaLevel: ['SOELLE', true] })
        await createMember('sysken', { classLevel: ['FIVE', true], omegaLevel: ['SYSKEN', true] })
        await createMember('archived', { classLevel: ['ONE', true], omegaLevel: ['SYSKEN', true], archived: true })
        await createMember('graduated', { classLevel: ['GRADUATED', true], omegaLevel: ['SYSKEN', true] })
        await createMember('leftclass', { classLevel: ['TWO', false], omegaLevel: ['SYSKEN', true] })
        await createMember('leftomega', { classLevel: ['TWO', true], omegaLevel: ['SYSKEN', false] })
        await createMember('onlyclass', { classLevel: ['TWO', true] })
        await createMember('onlyomega', { omegaLevel: ['SYSKEN', true] })
        await createMember('notadmitted', { classLevel: ['TWO', true], omegaLevel: ['DEN_GEMENE_HOB', true] })

        const page: Page<number, UserCursor> = { pageSize: 50, page: 0, cursor: null }
        const details: UserDetails = { partOfName: word, groups: [], sort: { field: 'username', direction: 'asc' } }
        const params = { paging: { page, details } }
        const namesOf = (users: { username: string }[]) => users.map(({ username }) => username.slice(word.length))

        const active = ['soelle', 'sysken']
        expect(namesOf(await userOperations.readPage.internalCall({ params }))).toEqual(active)
        const { rows } = await userOperations.search().internalCall({ params: { query: word } })
        expect(namesOf(rows).sort()).toEqual(active)
        expect(namesOf(await userOperations.readArchivedPage.internalCall({ params }))).toEqual(['archived'])
        expect(namesOf(await userOperations.readUnarchivedPage.internalCall({ params }))).toEqual([
            'graduated', 'leftclass', 'leftomega', 'notadmitted', 'onlyclass', 'onlyomega', 'soelle', 'sysken',
        ])
    })
})

test('a user is looked up by at least one field', async () => {
    await createInvitedUser('lookedupbynothing')
    const { read, readBasic, readOrNull, readUserWithBalance } = userOperations
    for (const lookup of [read, readBasic, readOrNull, readUserWithBalance]) {
        await expect(lookup.internalCall({ params: {} })).rejects.toThrow(Smorekopp)
    }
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

    test('the next page goes on after the last row, also when it is deleted', async () => {
        // Alike but for the last name, then but for the first, then but for the username.
        const inOrder = [
            { username: 'nextpage-d', firstname: 'Bo', lastname: 'Aasen' },
            { username: 'nextpage-c', firstname: 'Ada', lastname: 'Berg' },
            { username: 'nextpage-a', firstname: 'Bo', lastname: 'Berg' },
            { username: 'nextpage-b', firstname: 'Bo', lastname: 'Berg' },
            { username: 'nextpage-e', firstname: 'Ada', lastname: 'Dahl' },
        ]
        const byUsername = [...inOrder].sort((one, other) => one.username.localeCompare(other.username))

        for (const [field, sorted] of [['name', inOrder], ['username', byUsername]] as const) {
            for (const direction of ['asc', 'desc'] as const) {
                await prisma.user.deleteMany({ where: { username: { startsWith: 'nextpage-' } } })
                for (const user of inOrder) {
                    await userOperations.create.internalCall({ data: { ...user, email: `${user.username}@omega.ntnu.no` } })
                }
                const details = { partOfName: 'nextpage-', groups: [], sort: { field, direction } }
                const read = (page: Page<number, UserCursor>) =>
                    userOperations.readUnarchivedPage.internalCall({ params: { paging: { page, details } } })

                const first = await read({ page: 0, cursor: null, pageSize: 3 })
                const { firstname, lastname, username } = first[2]
                await prisma.user.delete({ where: { username } })
                const second = await read({ page: 1, cursor: { firstname, lastname, username }, pageSize: 3 })

                const expected = sorted.map(user => user.username)
                expect([...first, ...second].map(user => user.username))
                    .toEqual(direction === 'asc' ? expected : expected.reverse())
            }
        }
    })

    test('every group of the filter holds the user, by the order asked for or at present', async () => {
        const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
        const [one, other] = await prisma.group.findMany({ where: { groupType: 'INTEREST_GROUP' }, take: 2 })
        const createIn = async (username: string, memberships: Prisma.MembershipUncheckedCreateWithoutUserInput[]) => {
            const { id } = await createInvitedUser(username)
            await prisma.membership.createMany({ data: memberships.map(membership => ({ ...membership, userId: id })) })
        }
        const active = { order, active: true, admin: true, title: 'Sjef' }
        const former = { order, active: false, admin: false, title: 'Gammel' }
        await createIn('groupfilterboth', [{ ...active, groupId: one.id }, { ...active, groupId: other.id }])
        await createIn('groupfilterone', [{ ...active, groupId: one.id }])
        await createIn('groupfilternone', [])
        await createIn('groupfilterformer', [{ ...former, groupId: one.id }, { ...active, groupId: other.id }])

        const read = (groups: UserDetails['groups'], selectedGroup?: UserDetails['selectedGroup']) =>
            userOperations.readUnarchivedPage.internalCall({
                params: { paging: { page: firstPage, details: { partOfName: 'groupfilter', groups, selectedGroup } } },
            })
        const found = async (...groups: UserDetails['groups']) =>
            (await read(groups)).map(({ username }) => username.replace('groupfilter', ''))

        expect(await found({ groupId: one.id, groupOrder: 'ACTIVE' })).toEqual(['both', 'one'])
        expect(await found({ groupId: one.id, groupOrder: order })).toEqual(['both', 'former', 'one'])
        expect(await found({ groupId: one.id, groupOrder: order }, { groupId: other.id, groupOrder: 'ACTIVE' }))
            .toEqual(['both', 'former'])
        expect(await found({ groupId: one.id, groupOrder: order - 1 })).toEqual([])

        const selected = await read([], { groupId: one.id, groupOrder: order })
        expect(selected.map(({ selectedGroupInfo }) => selectedGroupInfo)).toEqual([
            { title: 'Sjef', admin: true },
            { title: 'Gammel', admin: false },
            { title: 'Sjef', admin: true },
        ])
    })
})

test('a profile shows the committees by whether they are at present, and only the present of the other groups', async () => {
    const user = await createInvitedUser('profilegroups')
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    const committee = await committeeOperations.create.internalCall({ data: { name: 'Profilkom', shortName: 'profilkom' } })
    const interestGroups = await prisma.interestGroup.findMany({ take: 2 })
    const studyProgrammes = await prisma.studyProgramme.findMany({ take: 2 })
    const memberOf = (groupId: number, active: boolean, ofOrder = order) =>
        ({ userId: user.id, groupId, order: ofOrder, active, admin: false, title: `Tittel ${ofOrder}` })
    await prisma.membership.createMany({
        data: [
            memberOf(committee.groupId, false, order - 2),
            memberOf(committee.groupId, true),
            memberOf(committee.groupId, false, order - 1),
            memberOf(interestGroups[0].groupId, true),
            memberOf(interestGroups[1].groupId, false),
            memberOf(studyProgrammes[0].groupId, true),
            memberOf(studyProgrammes[1].groupId, false),
        ],
    })

    const { groups } = await userOperations.readProfile.internalCall({ params: { username: 'ProfileGroups' } })

    const inCommittee = (ofOrder: number, active: boolean) =>
        ({ title: `Tittel ${ofOrder}`, order: ofOrder, active, committee: { name: 'Profilkom', shortName: 'profilkom' } })
    const [{ id, name, code }] = studyProgrammes
    expect(groups).toEqual({
        committeeMemberships: {
            active: [inCommittee(order, true)],
            historical: [inCommittee(order - 1, false), inCommittee(order - 2, false)],
        },
        activeStudyProgrammes: [{ groupId: studyProgrammes[0].groupId, order, studyProgramme: { id, name, code } }],
        activeInterestGroups: [{
            title: `Tittel ${order}`,
            order,
            interestGroup: { id: interestGroups[0].id, name: interestGroups[0].name },
        }],
    })
})
