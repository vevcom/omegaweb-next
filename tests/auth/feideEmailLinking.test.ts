import { feideLoginMayLinkByEmail } from '@/auth/nextAuth/feideEmailLinking'
import { prisma } from '@/prisma-pn-client-instance'
import { describe, expect, test } from '@jest/globals'

let userCounter = 0

async function createUser({ withPassword = false, archived = false }: { withPassword?: boolean, archived?: boolean } = {}) {
    const username = `feide-link-${++userCounter}`
    const email = `${username}@stud.ntnu.no`
    const user = await prisma.user.create({
        data: {
            username,
            email,
            archived,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })
    if (withPassword) {
        await prisma.credentials.create({
            data: { userId: user.id, username, email, passwordHash: 'not-a-real-hash' },
        })
    }
    return user
}

function loginOf(email: string, realms: string[] = []) {
    return {
        providerAccountId: `feide-sub-${email}`,
        email,
        readRealms: () => realms,
    }
}

describe('linking a Feide login to an existing user by email', () => {
    test('links an unclaimed user when the Feide user studies at an allowed institution', async () => {
        const user = await createUser()
        expect(await feideLoginMayLinkByEmail(prisma, loginOf(user.email, ['ntnu.no']))).toBe(true)
    })

    test('refuses a Feide user from another institution', async () => {
        const user = await createUser()
        expect(await feideLoginMayLinkByEmail(prisma, loginOf(user.email, ['uio.no']))).toBe(false)
    })

    test('refuses a Feide user with no study programme', async () => {
        const user = await createUser()
        expect(await feideLoginMayLinkByEmail(prisma, loginOf(user.email))).toBe(false)
    })

    test('refuses a user that has a password', async () => {
        const user = await createUser({ withPassword: true })
        expect(await feideLoginMayLinkByEmail(prisma, loginOf(user.email, ['ntnu.no']))).toBe(false)
    })

    test('refuses a user that already has a Feide account', async () => {
        const user = await createUser()
        await prisma.feideAccount.create({ data: {
            id: `other-sub-${user.id}`,
            email: `other-${user.email}`,
            expiresAt: new Date(),
            issuedAt: new Date(),
            userId: user.id,
        } })
        expect(await feideLoginMayLinkByEmail(prisma, loginOf(user.email, ['ntnu.no']))).toBe(false)
    })

    test('refuses an email that is one user\'s own and that of another\'s Feide account, whoever came first', async () => {
        const linkFeideAccount = (user: { id: number }, email: string) => prisma.feideAccount.create({ data: {
            id: `other-sub-${user.id}`,
            email,
            expiresAt: new Date(),
            issuedAt: new Date(),
            userId: user.id,
        } })
        const [firstOwner, claimed, lastOwner] = [await createUser(), await createUser(), await createUser()]

        await linkFeideAccount(claimed, firstOwner.email)
        expect(await feideLoginMayLinkByEmail(prisma, loginOf(firstOwner.email, ['ntnu.no']))).toBe(false)

        await prisma.feideAccount.update({ where: { userId: claimed.id }, data: { email: lastOwner.email } })
        expect(await feideLoginMayLinkByEmail(prisma, loginOf(lastOwner.email, ['ntnu.no']))).toBe(false)
    })

    test('lets a new email through to create a new user, whatever the realm', async () => {
        expect(await feideLoginMayLinkByEmail(prisma, loginOf('ny-bruker@uio.no', ['uio.no']))).toBe(true)
    })

    test('lets an already linked Feide account log in', async () => {
        const user = await createUser({ withPassword: true })
        const login = loginOf(user.email, ['uio.no'])
        await prisma.feideAccount.create({ data: {
            id: login.providerAccountId,
            email: user.email,
            expiresAt: new Date(),
            issuedAt: new Date(),
            userId: user.id,
        } })
        expect(await feideLoginMayLinkByEmail(prisma, login)).toBe(true)
    })

    test('treats an archived user with the email as if it did not exist', async () => {
        const user = await createUser({ archived: true })
        expect(await feideLoginMayLinkByEmail(prisma, loginOf(user.email))).toBe(true)
    })
})
