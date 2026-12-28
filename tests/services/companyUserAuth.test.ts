import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { decryptAndComparePassword } from '@/auth/passwordHash'
import { generateResetPasswordJWT, generateVerifyEmailJWT } from '@/services/accountFlows/tokens'
import { authOperations } from '@/services/auth/operations'
import { companySessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { companyUserOperations } from '@/services/careers/companies/users/operations'
import { companyUserAuthOperations } from '@/services/careers/companies/users/auth/operations'
import { recordSentMail, waitUntil } from 'tests/utils'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { render } from '@react-email/render'
import { renderToStaticMarkup } from 'react-dom/server'

const companyAdmin = Session.fromJsObject({ user: null, permissions: ['COMPANY_ADMIN'], memberships: [] })
const PASSWORD = 'et-langt-nok-passord-123'

let companyId: number

async function createCompanyUser(email: string) {
    return prisma.companyUser.create({
        data: { companyId, email, firstname: 'Kari', lastname: 'Nordmann' },
    })
}

const passwordToken = (companyUserId: number, email: string, expiresIn = 60 * 60) =>
    generateResetPasswordJWT('companyresetpassword', companyUserId, email, expiresIn)

const choosePassword = (token: string, password = PASSWORD) => companyUserAuthOperations.accountFlows.resetPassword({
    params: { token },
    data: { password, confirmPassword: password },
    session: Session.empty(),
})

beforeAll(async () => {
    const company = await prisma.company.create({ data: { name: 'Kontotest AS', description: '' } })
    companyId = company.id
})

describe('the password link of a company user', () => {
    test('it is mailed to the company user', async () => {
        const companyUser = await createCompanyUser('konto-lenke@example.com')
        const sentMail = recordSentMail()

        await companyUserAuthOperations.sendPasswordLink({ params: { id: companyUser.id }, session: companyAdmin })

        expect(sentMail).toHaveBeenCalledTimes(1)
        const [[mail]] = sentMail.mock.calls
        expect(mail.to).toBe('konto-lenke@example.com')
        expect(mail.subject).toBe('Velg passord hos Contactor')
    })

    test('its mail says that it was asked for, not that the company user is new or forgot a password', async () => {
        const companyUser = await createCompanyUser('konto-bedt-om@example.com')
        const sentMail = recordSentMail()
        jest.mocked(render).mockImplementationOnce(body => Promise.resolve(renderToStaticMarkup(body)))

        await companyUserAuthOperations.sendPasswordLink({ params: { id: companyUser.id }, session: companyAdmin })

        const [[mail]] = sentMail.mock.calls
        expect(mail.subject).toBe('Velg passord hos Contactor')
        expect(mail.html).toContain('bedt om en lenke for å velge passord')
        expect(mail.html).not.toContain('registrert som bruker')
        expect(mail.html).not.toContain('Glemt passord')
    })

    test('sending it is for those who may manage the company user, and the company user themself', async () => {
        const companyUser = await createCompanyUser('konto-hvem@example.com')
        const other = await createCompanyUser('konto-kollega@example.com')
        const sentMail = recordSentMail()
        const sessionOf = async (id: number) => {
            await prisma.companyUser.update({
                where: { id },
                data: { credentials: { create: { passwordHash: 'not a hash anyone can match' } } },
            })
            return Session.fromToken(await companySessionTokenOf(id))
        }

        await expect(companyUserAuthOperations.sendPasswordLink({
            params: { id: companyUser.id },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        await expect(companyUserAuthOperations.sendPasswordLink({
            params: { id: companyUser.id },
            session: await sessionOf(other.id),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(sentMail).not.toHaveBeenCalled()

        await companyUserAuthOperations.sendPasswordLink({
            params: { id: companyUser.id },
            session: await sessionOf(companyUser.id),
        })
        expect(sentMail).toHaveBeenCalledTimes(1)
    })

    test('it is not sent to a deactivated company user', async () => {
        const companyUser = await createCompanyUser('konto-deaktivert@example.com')
        await prisma.companyUser.update({ where: { id: companyUser.id }, data: { active: false } })

        await expect(companyUserAuthOperations.sendPasswordLink({
            params: { id: companyUser.id },
            session: companyAdmin,
        })).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
    })

    test('the mail to a new company user says so, and the one for a forgotten password says it was asked for', async () => {
        const sentMail = recordSentMail()
        jest.mocked(render).mockImplementation(body => Promise.resolve(renderToStaticMarkup(body)))

        const { email } = await companyUserOperations.create.internalCall({
            params: { companyId },
            data: { email: 'konto-ny@example.com', firstname: 'Kari', lastname: 'Nordmann', admin: false },
        })
        await waitUntil(() => sentMail.mock.calls.length === 1)
        await companyUserAuthOperations.accountFlows.sendResetPasswordEmail({
            params: { site: 'CAREERS' },
            data: { email },
            session: Session.empty(),
        })
        await waitUntil(() => sentMail.mock.calls.length === 2)

        const [[toNew], [ofForgotten]] = sentMail.mock.calls
        expect(toNew.subject).toBe('Velg passord hos Contactor')
        expect(toNew.html).toContain('registrert som bruker')
        expect(toNew.html).not.toContain('Glemt passord')
        expect(ofForgotten.subject).toBe('Glemt passord hos Contactor')
        expect(ofForgotten.html).toContain('trykket på «Glemt passord?»')
        expect(ofForgotten.html).not.toContain('registrert som bruker')
    })

    test('asked for by email, it answers the same whether the email is a company user or not', async () => {
        await createCompanyUser('konto-glemt@example.com')
        const sentMail = recordSentMail()

        // The unknown email first, so its lookup is done by the time the mail of the known one is.
        const unknown = await companyUserAuthOperations.accountFlows.sendResetPasswordEmail({
            params: { site: 'CAREERS' },
            data: { email: 'konto-ingen@example.com' },
            session: Session.empty(),
        })
        const known = await companyUserAuthOperations.accountFlows.sendResetPasswordEmail({
            params: { site: 'CAREERS' },
            data: { email: 'Konto-Glemt@example.com' },
            session: Session.empty(),
        })
        expect(known).toBe('konto-glemt@example.com')
        expect(unknown).toBe('konto-ingen@example.com')

        // The mail is sent without being awaited.
        await waitUntil(() => sentMail.mock.calls.length > 0)
        expect(sentMail.mock.calls.map(([mail]) => mail.to)).toEqual(['konto-glemt@example.com'])
    })
})

describe('choosing a password as a company user', () => {
    test('the first password is set, the email is verified and earlier sessions end', async () => {
        const companyUser = await createCompanyUser('konto-forste@example.com')
        const { sid } = await companySessionTokenOf(companyUser.id)

        await choosePassword(passwordToken(companyUser.id, companyUser.email))

        const stored = await prisma.companyUser.findUniqueOrThrow({
            where: { id: companyUser.id },
            include: { credentials: true },
        })
        expect(stored.credentials).not.toBeNull()
        expect(await decryptAndComparePassword(PASSWORD, stored.credentials?.passwordHash ?? '')).toBe(true)
        expect(stored.emailVerified).not.toBeNull()
        expect(await prisma.loginSession.findUniqueOrThrow({ where: { id: sid } })).toMatchObject({
            endedAt: expect.any(Date),
        })
    })

    test('the link is spent by the password it sets', async () => {
        const companyUser = await createCompanyUser('konto-brukt@example.com')
        const token = passwordToken(companyUser.id, companyUser.email)

        await choosePassword(token)
        // The password is newer than the link from the next second on.
        await new Promise(resolve => setTimeout(resolve, 1100))
        await expect(choosePassword(token, 'et-annet-langt-passord-456'))
            .rejects.toThrow(new Smorekopp('JWT INVALID'))
    })

    test('a link used twice at once sets one password', async () => {
        const companyUser = await createCompanyUser('konto-samtidig@example.com')
        const token = passwordToken(companyUser.id, companyUser.email)

        const outcomes = await Promise.allSettled([
            choosePassword(token),
            choosePassword(token, 'et-annet-langt-passord-456'),
        ])

        expect(outcomes.map(outcome => outcome.status).sort()).toEqual(['fulfilled', 'rejected'])
    })

    test('a link sent to an email the company user has since left sets no password', async () => {
        const companyUser = await createCompanyUser('konto-byttet@example.com')

        await expect(choosePassword(passwordToken(companyUser.id, 'konto-gammel@example.com')))
            .rejects.toThrow(new Smorekopp('JWT INVALID'))

        const stored = await prisma.companyUser.findUniqueOrThrow({
            where: { id: companyUser.id },
            include: { credentials: true },
        })
        expect(stored.credentials).toBeNull()
        expect(stored.emailVerified).toBeNull()
    })

    test('an expired link, and one for a deactivated company user, are refused', async () => {
        const companyUser = await createCompanyUser('konto-utlopt@example.com')
        await expect(choosePassword(passwordToken(companyUser.id, companyUser.email, -60)))
            .rejects.toThrow(new Smorekopp('JWT EXPIRED'))

        await prisma.companyUser.update({ where: { id: companyUser.id }, data: { active: false } })
        await expect(choosePassword(passwordToken(companyUser.id, companyUser.email)))
            .rejects.toThrow(new Smorekopp('NOT FOUND'))
    })

    test('a password is held to what a user\'s is', async () => {
        const companyUser = await createCompanyUser('konto-kort@example.com')
        await expect(choosePassword(passwordToken(companyUser.id, companyUser.email), 'kort'))
            .rejects.toThrow(new Smorekopp('BAD DATA'))
    })

    test('a link of a company user does nothing to the user with the same id, and the other way round', async () => {
        const companyUser = await createCompanyUser('konto-kryss@example.com')
        // A company user's token, naming the id of a user.
        await expect(authOperations.accountFlows.resetPassword({
            params: { token: passwordToken(1, 'en-bruker@example.com') },
            data: { password: PASSWORD, confirmPassword: PASSWORD },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('JWT INVALID'))
        // A user's token, naming the id of a company user.
        await expect(choosePassword(generateResetPasswordJWT('resetpassword', companyUser.id, companyUser.email, 60 * 60)))
            .rejects.toThrow(new Smorekopp('JWT INVALID'))
    })
})

describe('changing the email of a company user', () => {
    const verifyEmailToken = (companyUserId: number, email: string) =>
        generateVerifyEmailJWT('companyverifyemail', companyUserId, email, 60 * 60)

    async function createWithPassword(email: string) {
        const companyUser = await createCompanyUser(email)
        await choosePassword(passwordToken(companyUser.id, companyUser.email))
        return companyUser
    }

    test('asking for a new email changes nothing, and mails the new address a link', async () => {
        const companyUser = await createCompanyUser('epost-gammel@example.com')
        const sentMail = recordSentMail()

        const result = await companyUserAuthOperations.registerNewEmail({
            params: { id: companyUser.id },
            data: { email: 'Epost-Ny@example.com' },
            session: companyAdmin,
        })
        expect(result).toEqual({ verified: false, email: 'epost-ny@example.com' })
        expect(sentMail.mock.calls.map(([mail]) => mail.to)).toEqual(['epost-ny@example.com'])

        const stored = await prisma.companyUser.findUniqueOrThrow({ where: { id: companyUser.id } })
        expect(stored.email).toBe('epost-gammel@example.com')
    })

    test('a company user changing their own email gives their password, those who manage them do not', async () => {
        const companyUser = await createWithPassword('epost-selv@example.com')
        const self = Session.fromToken(await companySessionTokenOf(companyUser.id))
        recordSentMail()

        await expect(companyUserAuthOperations.registerNewEmail({
            params: { id: companyUser.id, changedByCompanyUserId: companyUser.id },
            data: { email: 'epost-selv-ny@example.com' },
            session: self,
        })).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        await expect(companyUserAuthOperations.registerNewEmail({
            params: { id: companyUser.id, changedByCompanyUserId: companyUser.id },
            data: { email: 'epost-selv-ny@example.com', currentPassword: 'feil-passord-som-er-langt' },
            session: self,
        })).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        await expect(companyUserAuthOperations.registerNewEmail({
            params: { id: companyUser.id, changedByCompanyUserId: companyUser.id },
            data: { email: 'epost-selv-ny@example.com', currentPassword: PASSWORD },
            session: self,
        })).resolves.toEqual({ verified: false, email: 'epost-selv-ny@example.com' })
    })

    test('a company user cannot say someone else is changing their email, to skip the password', async () => {
        const companyUser = await createWithPassword('epost-utgir@example.com')
        const self = Session.fromToken(await companySessionTokenOf(companyUser.id))
        recordSentMail()

        await expect(companyUserAuthOperations.registerNewEmail({
            params: { id: companyUser.id },
            data: { email: 'epost-utgir-ny@example.com' },
            session: self,
        })).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
    })

    test('an email another company user has is refused before any mail is sent', async () => {
        const companyUser = await createCompanyUser('epost-opptatt-en@example.com')
        await createCompanyUser('epost-opptatt-to@example.com')
        const sentMail = recordSentMail()

        await expect(companyUserAuthOperations.registerNewEmail({
            params: { id: companyUser.id },
            data: { email: 'epost-opptatt-to@example.com' },
            session: companyAdmin,
        })).rejects.toThrow(new Smorekopp('DUPLICATE'))
        expect(sentMail).not.toHaveBeenCalled()
    })

    test('following the link makes the email theirs and verified, and tells the old address', async () => {
        const companyUser = await createCompanyUser('epost-bekreft@example.com')
        const sentMail = recordSentMail()

        const verified = await companyUserAuthOperations.accountFlows.verifyEmail({
            params: { token: verifyEmailToken(companyUser.id, 'epost-bekreftet@example.com') },
            session: Session.empty(),
        })
        expect(verified.email).toBe('epost-bekreftet@example.com')
        expect(verified.emailVerified).not.toBeNull()
        expect(sentMail.mock.calls.map(([mail]) => mail.to)).toEqual(['epost-bekreft@example.com'])
    })

    test('a link is spent by a later verification, and a user\'s link is not a company user\'s', async () => {
        const companyUser = await createCompanyUser('epost-brukt@example.com')
        recordSentMail()
        const first = verifyEmailToken(companyUser.id, 'epost-brukt-forste@example.com')
        const second = verifyEmailToken(companyUser.id, 'epost-brukt-andre@example.com')
        // A link is issued at a millisecond, and only a verification after that one spends it.
        await new Promise(resolve => setTimeout(resolve, 10))

        await companyUserAuthOperations.accountFlows.verifyEmail({ params: { token: second }, session: Session.empty() })
        await expect(companyUserAuthOperations.accountFlows.verifyEmail({
            params: { token: first },
            session: Session.empty(),
        }))
            .rejects.toThrow(new Smorekopp('JWT INVALID'))
        await expect(companyUserAuthOperations.accountFlows.verifyEmail({
            params: { token: generateVerifyEmailJWT('verifyemail', companyUser.id, 'epost-kryss@example.com', 60 * 60) },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('JWT INVALID'))
    })
})
