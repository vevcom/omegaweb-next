import { Session } from '@/auth/session/Session'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { companySessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { userPrivateSelection } from '@/services/users/constants'
import { companyUserOperations } from '@/services/careers/companies/users/operations'
import { searchMaxLength } from '@/services/search/constants'
import { careerAdminNavDef } from '@/app/(careers)/career/admin/careerAdminNavDef'
import { recordSentMail, waitUntil } from 'tests/utils'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import type { SessionMaybeUser } from '@/auth/session/Session'

const companyAdmin = Session.fromJsObject({ user: null, permissions: ['COMPANY_ADMIN'], memberships: [] })

let companyId: number
let otherCompanyId: number
let sentMail: ReturnType<typeof recordSentMail>

async function register(email: string, admin = false) {
    return await companyUserOperations.create({
        params: { companyId },
        data: { email, firstname: 'Kari', lastname: 'Nordmann', admin },
        session: companyAdmin,
    })
}

beforeAll(async () => {
    const company = await prisma.company.create({ data: { name: 'Brukertest AS', description: '' } })
    const otherCompany = await prisma.company.create({ data: { name: 'Brukertest To AS', description: '' } })
    companyId = company.id
    otherCompanyId = otherCompany.id
    sentMail = recordSentMail()
})

describe('company users', () => {
    test('registering a company user is not open to just anyone', async () => {
        await expect(companyUserOperations.create({
            params: { companyId },
            data: { email: 'stengt@example.com', firstname: 'Kari', lastname: 'Nordmann', admin: false },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect(await prisma.companyUser.count({ where: { email: 'stengt@example.com' } })).toBe(0)
    })

    test('a registered company user is active, has no password and an email stored in lower case', async () => {
        const companyUser = await register('Kari.Nordmann@Example.com')
        expect(companyUser).toMatchObject({
            companyId,
            email: 'kari.nordmann@example.com',
            admin: false,
            active: true,
            emailVerified: null,
        })

        const read = await companyUserOperations.read({ params: { id: companyUser.id }, session: companyAdmin })
        expect(read.credentials).toBeNull()
        expect(read.company.name).toBe('Brukertest AS')
    })

    test('a registered company user is mailed the link to choose a password by', async () => {
        await register('ny-lenke@example.com')

        // The mail is sent without being awaited.
        const mailsToThem = () => sentMail.mock.calls.filter(([mail]) => mail.to === 'ny-lenke@example.com')
        await waitUntil(() => mailsToThem().length > 0)
        expect(mailsToThem()[0][0].subject).toBe('Velg passord hos Contactor')
    })

    test('an email belongs to one company user, across companies', async () => {
        await register('delt@example.com')
        await expect(companyUserOperations.create({
            params: { companyId: otherCompanyId },
            data: { email: 'delt@example.com', firstname: 'Ola', lastname: 'Nordmann', admin: false },
            session: companyAdmin,
        })).rejects.toThrow(new Smorekopp('DUPLICATE'))
    })

    test('the users of a company are listed with the admins first, and not those of other companies', async () => {
        await register('admin@example.com', true)
        await companyUserOperations.create({
            params: { companyId: otherCompanyId },
            data: { email: 'annen@example.com', firstname: 'Ola', lastname: 'Nordmann', admin: false },
            session: companyAdmin,
        })

        const companyUsers = await companyUserOperations.readOfCompany({ params: { companyId }, session: companyAdmin })
        expect(companyUsers[0].email).toBe('admin@example.com')
        expect(companyUsers.map(companyUser => companyUser.email)).not.toContain('annen@example.com')
    })

    test('changing the role ends the sessions that carry the old one', async () => {
        const companyUser = await register('rolle@example.com')
        const { sid } = await companySessionTokenOf(companyUser.id)
        const updated = await companyUserOperations.updateRole({
            params: { id: companyUser.id },
            data: { admin: true, active: false },
            session: companyAdmin,
        })
        expect(updated).toMatchObject({ admin: true, active: false })

        const { endedAt } = await prisma.loginSession.findUniqueOrThrow({ where: { id: sid } })
        expect(endedAt).not.toBeNull()
    })

    test('deleting a company removes its users', async () => {
        const company = await prisma.company.create({ data: { name: 'Brukertest Slett AS', description: '' } })
        await companyUserOperations.create({
            params: { companyId: company.id },
            data: { email: 'slettes@example.com', firstname: 'Per', lastname: 'Nordmann', admin: false },
            session: companyAdmin,
        })

        await prisma.company.delete({ where: { id: company.id } })
        expect(await prisma.companyUser.count({ where: { email: 'slettes@example.com' } })).toBe(0)
    })
})

describe('the search for company users across companies', () => {
    const search = (query: string, session: SessionMaybeUser = companyAdmin) =>
        companyUserOperations.searchAcrossCompanies({ params: { query }, session })
    const emailsFound = async (query: string) => (await search(query)).map(companyUser => companyUser.email)

    let firstCompany: { id: number, name: string }
    let secondCompany: { id: number, name: string }

    beforeAll(async () => {
        firstCompany = await prisma.company.create({ data: { name: 'Søketest AS', description: '' } })
        secondCompany = await prisma.company.create({ data: { name: 'Søketest To AS', description: '' } })
        await prisma.companyUser.createMany({
            data: [
                { companyId: firstCompany.id, firstname: 'Synnøve', lastname: 'Zetlitz', email: 'post@soketest.example' },
                {
                    companyId: secondCompany.id, firstname: 'Aslaug', lastname: 'Zetlitz-Moe', email: 'moe@annet.example',
                    admin: true, active: false,
                },
                { companyId: firstCompany.id, firstname: 'Under_strek', lastname: 'Quux', email: 'a_b@tegn.example' },
                { companyId: firstCompany.id, firstname: 'Understrek', lastname: 'Quux', email: 'axb@tegn.example' },
                { companyId: firstCompany.id, firstname: 'Hundre%', lastname: 'Quux', email: 'hundre@tegn.example' },
                { companyId: firstCompany.id, firstname: 'Skrå\\strek', lastname: 'Quux', email: 'skraa@tegn.example' },
            ],
        })
    })

    test('finds by a part of the name across companies, whatever the case', async () => {
        // Aslaug before Synnøve, though registered after.
        expect(await emailsFound('zETLit')).toEqual(['moe@annet.example', 'post@soketest.example'])
        expect(await emailsFound('SYNNØ')).toEqual(['post@soketest.example'])
    })

    test('finds a letter typed as a base letter and a combining mark', async () => {
        const decomposed = 'Skrå'.normalize('NFD')
        expect(decomposed).not.toBe('Skrå')
        expect(await emailsFound(decomposed)).toEqual(['skraa@tegn.example'])
    })

    test('finds by a part of the email, whatever the case', async () => {
        expect(await emailsFound('T@SOKEtest')).toEqual(['post@soketest.example'])
    })

    test('finds by the whole name, with every word matching', async () => {
        expect(await emailsFound('  Synnøve  Zetlitz ')).toEqual(['post@soketest.example'])
        expect(await emailsFound('Synnøve Moe')).toEqual([])
    })

    test('%, _ and the backslash match themselves', async () => {
        expect(await emailsFound('%%')).toEqual([])
        expect(await emailsFound('e%')).toEqual(['hundre@tegn.example'])
        expect(await emailsFound('__')).toEqual([])
        expect(await emailsFound('a_b')).toEqual(['a_b@tegn.example'])
        expect(await emailsFound('å\\s')).toEqual(['skraa@tegn.example'])
    })

    test('answers with what tells the user apart and leads to them, and nothing more', async () => {
        expect(await search('moe@annet')).toStrictEqual([{
            id: expect.any(Number),
            firstname: 'Aslaug',
            lastname: 'Zetlitz-Moe',
            email: 'moe@annet.example',
            admin: true,
            active: false,
            company: { id: secondCompany.id, name: 'Søketest To AS' },
        }])
    })

    test('answers with the first 20, by name and then by id', async () => {
        const created = await prisma.companyUser.createManyAndReturn({
            data: Array.from({ length: 25 }, (_, index) => ({
                companyId: index % 2 ? firstCompany.id : secondCompany.id,
                firstname: 'Mange',
                // The last three come first by name, and the others share one.
                lastname: index < 22 ? 'Like' : `A${24 - index}`,
                email: `mange-${index}@grense.example`,
            })),
            select: { id: true, email: true },
        })
        // A rewritten row is stored last, so an order left to the database shows.
        await prisma.companyUser.update({ where: { id: created[0].id }, data: { admin: true } })

        const expected = [created[24], created[23], created[22], ...created.slice(0, 17)]
        expect(await emailsFound('grense')).toEqual(expected.map(companyUser => companyUser.email))
    })

    test('refuses a text of one character, however much space is around it, and one over the longest', async () => {
        for (const query of ['', 'z', '  z  ', 'z'.repeat(searchMaxLength + 1)]) {
            await expect(search(query)).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
        }
    })

    test('is refused to all but those who administer the companies, also in the admin menu', async () => {
        const companyUserSession = (admin: boolean) => Session.fromJsObject({
            user: null,
            companyUser: {
                id: 1, email: 'post@soketest.example', firstname: 'Synnøve', lastname: 'Zetlitz', admin,
                company: { id: firstCompany.id, name: firstCompany.name },
            },
            permissions: [],
            memberships: [],
        })
        const user = await prisma.user.create({
            data: {
                username: 'soketest-medlem',
                email: 'soketest-medlem@test.test',
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
            },
            select: userPrivateSelection,
        })
        const member = Session.fromJsObject({ user, permissions: ['COMPANY_USE'], memberships: [] })
        const menuOf = async (session: SessionMaybeUser) =>
            (await careerAdminNavDef.visible(session)).map(link => link.key)

        // The menu reads who owns the mail lists through a server capability, and there is no request here.
        const sessionOfRender = jest.spyOn(RenderCacheServerSession, 'fromNextAuth').mockResolvedValue(Session.empty())
        for (const [session, errorCode] of [
            [Session.empty(), 'UNAUTHENTICATED'],
            [member, 'UNAUTHORIZED'],
            [companyUserSession(false), 'UNAUTHORIZED'],
            [companyUserSession(true), 'UNAUTHORIZED'],
        ] as const) {
            await expect(search('zetlitz', session)).rejects.toMatchObject({ errorCode })
            expect(await menuOf(session)).not.toContain('companyUsers')
        }
        expect(await menuOf(companyAdmin)).toContain('companyUsers')
        sessionOfRender.mockRestore()
    })
})
