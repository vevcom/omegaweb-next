import VevenAdapter from '@/auth/nextAuth/VevenAdapter'
import { authOptions } from '@/auth/nextAuth/authOptions'
import logger from '@/lib/logger'
import { prisma } from '@/prisma-pn-client-instance'
import { expectNotFound } from 'tests/expectNotFound'
import { describe, expect, jest, test } from '@jest/globals'

const { createUser, getUser, getUserByEmail, updateUser } = VevenAdapter(prisma)

let userCounter = 0

function makeUser({ archived = false, feideEmail }: { archived?: boolean, feideEmail?: string } = {}) {
    const username = `adapter-${++userCounter}`
    return prisma.user.create({
        data: {
            username,
            email: `${username}@stud.ntnu.no`,
            archived,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            ...(feideEmail && { feideAccount: { create: {
                id: `feide-sub-${username}`,
                email: feideEmail,
                expiresAt: new Date(),
                issuedAt: new Date(),
            } } }),
        },
    })
}

const newUser = (username: string, email = `${username}@ny.no`) => ({
    id: 'not used',
    username,
    email,
    emailVerified: null,
    firstname: 'Kari',
    lastname: 'Nordmann',
})

describe('the user a login resolves to', () => {
    test('is found by id, and not once archived', async () => {
        const user = await makeUser()
        const archived = await makeUser({ archived: true })

        expect(await getUser(String(user.id))).toMatchObject({ id: String(user.id), email: user.email })
        expect(await getUser(String(archived.id))).toBeNull()
    })

    test('is the one whose own email it is, before the one whose Feide account has it', async () => {
        const byFeide = await makeUser({ feideEmail: 'feide-alene@stud.ntnu.no' })
        expect(await getUserByEmail('feide-alene@stud.ntnu.no')).toMatchObject({ id: String(byFeide.id) })

        const owner = await makeUser()
        await makeUser({ feideEmail: owner.email })
        expect(await getUserByEmail(owner.email)).toMatchObject({ id: String(owner.id) })
    })

    test('is never an archived one, by either email', async () => {
        const archived = await makeUser({ archived: true, feideEmail: 'arkivert-feide@stud.ntnu.no' })

        expect(await getUserByEmail(archived.email)).toBeNull()
        expect(await getUserByEmail('arkivert-feide@stud.ntnu.no')).toBeNull()
    })
})

describe('a user made at their first login with Feide', () => {
    test('is given another username when theirs is taken', async () => {
        const first = await createUser(newUser('kari'))
        const second = await createUser(newUser('KARI', 'kari2@ny.no'))
        const third = await createUser(newUser('kari', 'kari3@ny.no'))

        expect([first, second, third].map(({ username }) => username)).toEqual(['kari', 'karin', 'karino'])
        expect(await prisma.user.findUniqueOrThrow({ where: { username: 'karin' }, include: { ledgerAccount: true } }))
            .toMatchObject({ createdByFeideLoginOnOmegawebNext: true, emailVerified: null, ledgerAccount: { type: 'USER' } })
    })

    test('leaves no email in the log when it is refused', async () => {
        const { email } = await makeUser()
        const refusal: unknown = await createUser(newUser('avvist', email)).catch((error: unknown) => error)
        const logged = jest.spyOn(logger, 'error').mockImplementation(() => logger)

        authOptions.logger?.error?.('adapter_error_createUser', refusal instanceof Error ? refusal : new Error())

        expect(logged.mock.calls).toEqual([[expect.any(String), {
            code: 'adapter_error_createUser',
            metadata: expect.objectContaining({ constraint: 'User_email_key' }),
        }]])
        expect(JSON.stringify(logged.mock.calls)).not.toContain(email)
        logged.mockRestore()
    })
})

describe('a user updated by a login', () => {
    test('has their sessions marked as stale, and no one else\'s', async () => {
        const [user, other] = [await makeUser(), await makeUser()]
        const startSession = (userId: number) => prisma.loginSession.create({
            data: { id: `adapter-session-${userId}`, userId, expiresAt: new Date() },
        })
        await startSession(user.id)
        await startSession(other.id)

        expect(await updateUser({ id: String(user.id), firstname: 'Ola' })).toMatchObject({ firstname: 'Ola' })

        const revisions = await prisma.loginSession.findMany({
            where: { userId: { in: [user.id, other.id] } },
            select: { contentRevision: true },
            orderBy: { userId: 'asc' },
        })
        expect(revisions.map(({ contentRevision }) => contentRevision)).toEqual([1, 0])
    })

    test('is not found when there is none', () => expectNotFound(() => updateUser({ id: '999999', firstname: 'Ola' })))
})
