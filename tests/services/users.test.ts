import { Session } from '@/auth/session/Session'
import { ParseError, Smorekopp } from '@/services/error'
import { maxNumberOfGroupsInFilter } from '@/services/users/constants'
import { texts } from '@/services/users/texts'
import { texts as fieldTexts } from '@/lib/fields/texts'
import { prisma } from '@/prisma-pn-client-instance'
import { userOperations } from '@/services/users/operations'
import { decryptAndComparePassword } from '@/auth/passwordHash'
import { refusedAt } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'
import type { Language } from '@/lib/languages'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'
import type { Page } from '@/lib/paging/types'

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

describe('updateProfile', () => {
    test('a mobile number with spaces is refused', async () => {
        const user = await createInvitedUser('mobileone')

        await expect(userOperations.updateProfile({
            params: { username: user.username },
            data: { mobile: '987 65 432' },
            session: sessionOf(user),
        })).rejects.toMatchObject({
            errorCode: 'BAD DATA',
            ...refusedAt(['mobile'], texts.mobileDigitsOnly),
        })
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

describe('updateLanguage', () => {
    test('stores one of the languages on the user, whom nobody else sets it for', async () => {
        const user = await createInvitedUser('languageone')
        const other = await createInvitedUser('languagetwo')
        const updateLanguage = (username: string, language: Language) =>
            userOperations.updateLanguage({ params: { username }, data: { language }, session: sessionOf(user) })
        const languageOf = async ({ id }: { id: number }) =>
            (await prisma.user.findUniqueOrThrow({ where: { id } })).language

        await updateLanguage(user.username, 'en')
        await expect(updateLanguage(other.username, 'en')).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        // @ts-expect-error -- Danish is none of the languages
        await expect(updateLanguage(user.username, 'da')).rejects.toThrow(ParseError)

        expect(await languageOf(user)).toBe('en')
        expect(await languageOf(other)).toBeNull()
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

    test('too many groups in the filter are refused', async () => {
        const groups = Array.from({ length: maxNumberOfGroupsInFilter + 1 }, (_, groupId) => ({
            groupId,
            groupOrder: 'ACTIVE' as const,
        }))

        await expect(userOperations.readPage({
            params: { paging: { page: startOfList, details: { partOfName: '', groups } } },
            session: await sessionWith('pagesfilterer', ['USERS_USE']),
        })).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS', errors: [{ message: texts.tooManyGroupsInFilter }] })
    })

    test('a name that is too long to search for is refused', async () => {
        await expect(userOperations.readPage({
            params: { paging: { page: startOfList, details: { partOfName: 'a'.repeat(101), groups: [] } } },
            session: await sessionWith('pagessearcher', ['USERS_USE']),
        })).rejects.toMatchObject({
            errorCode: 'BAD PARAMETERS',
            ...refusedAt(['paging', 'details', 'partOfName'], fieldTexts.tooLong(100)),
        })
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
