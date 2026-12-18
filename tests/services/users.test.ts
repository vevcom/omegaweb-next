import { Session } from '@/auth/session/Session'
import { ParseError, Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { userOperations } from '@/services/users/operations'
import { decryptAndComparePassword } from '@/auth/passwordHash'
import { describe, expect, test } from '@jest/globals'

const PASSWORD = 'et-godt-passord-123'

/** A user invited with a verified email, who has not registered yet. */
async function createInvitedUser(username: string) {
    return userOperations.create({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
        bypassAuth: true,
    })
}

const sessionOf = (user: Awaited<ReturnType<typeof createInvitedUser>>) =>
    Session.fromJsObject({ user, permissions: [], memberships: [] })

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
        await userOperations.archive({ params: { id: user.id }, bypassAuth: true })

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

    async function usersAdminSession(username: string) {
        const admin = await createInvitedUser(username)
        return Session.fromJsObject({ user: admin, permissions: ['USERS_ADMIN'], memberships: [] })
    }
})

describe('readUnarchivedPage', () => {
    const firstPage = { pageSize: 10, page: 0, cursor: null } as const

    const usernamesFound = async (partOfName: string) => (await userOperations.readUnarchivedPage({
        params: { paging: { page: firstPage, details: { partOfName, groups: [] } } },
        bypassAuth: true,
    })).map(user => user.username)

    test('every word of the search matches some part of the name', async () => {
        await userOperations.create({
            data: {
                username: 'searchmiddlename',
                email: 'searchmiddlename@omega.ntnu.no',
                firstname: 'Martin Percy',
                lastname: 'Armstrong',
            },
            bypassAuth: true,
        })

        expect(await usernamesFound('Martin Armstrong')).toContain('searchmiddlename')
        expect(await usernamesFound('armstrong percy')).toContain('searchmiddlename')
        expect(await usernamesFound('  Martin   Armstrong ')).toContain('searchmiddlename')
        expect(await usernamesFound('Martin Aldrin')).not.toContain('searchmiddlename')
    })
})
