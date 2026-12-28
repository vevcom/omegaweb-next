import { Session } from '@/auth/session/Session'
import logger from '@/lib/logger'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { generateVerifyEmailJWT } from '@/services/accountFlows/tokens'
import { authOperations } from '@/services/auth/operations'
import { companyUserAuthOperations } from '@/services/careers/companies/users/auth/operations'
import { companyUserOperations } from '@/services/careers/companies/users/operations'
import { tellRegistrants } from '@/services/events/registration/tellRegistrants'
import { Smorekopp } from '@/services/error'
import { userOperations } from '@/services/users/operations'
import { recordSentMail, waitUntil } from 'tests/utils'
import { render } from '@react-email/render'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { decode } from 'jsonwebtoken'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Awaitable } from '@/lib/awaitable'
import type { SiteName } from '@/lib/sites/site'

/** One place a system mail is sent from. The mails of the cabin and the waiting list are tested with what sends them. */
type Sending = {
    /** Makes who the mail is to and about, by a name no other has, and gives what sends it. */
    prepare: (name: string, site?: SiteName) => Awaitable<{
        send: () => Promise<unknown>,
        to: string,
        /** What the one who sends it is answered, also when the mail is not sent if that is only logged. */
        answer: string | Record<string, unknown>,
        /** The line in the log when the mail is not sent. Left out when the one who sends it is told instead. */
        logLine?: string | (() => Promise<string>),
    }>,
    subject: string,
    body: string[],
    /** The link of the mail, by its path on Omega's site. With `isOfSite` it opens on the site it was asked for on. */
    link?: {
        path: string,
        livesForHours: number,
        isOfSite?: boolean,
        /** Whether the mail's operation logs why it cannot be made, and hands on an error it does not know. */
        isMadeInOperation?: boolean,
    },
    /** Whether the one who sends it is answered only once the mail server has the mail. */
    isAwaited: boolean,
}

let companyId: number
let nameCounter = 0
let sentMail: ReturnType<typeof recordSentMail>
let logged: jest.SpiedFunction<typeof logger.error>

const sendings: Record<string, Sending> = {
    'the link to verify a new email': {
        prepare: async (name, site = 'OMEGAWEB') => {
            const user = await createUser(name)
            const email = `${name}-ny@example.com`
            return {
                send: () => userOperations.registerNewEmail.internalCall({
                    params: { id: user.id, site },
                    data: { email },
                }),
                to: email,
                answer: { verified: false, email },
            }
        },
        subject: 'Bekreft e-post',
        body: ['Kari'],
        link: { path: '/verify-email', livesForHours: 8, isOfSite: true },
        isAwaited: true,
    },
    'the notice to the old email, of one changed to the trusted email of Feide': {
        prepare: async name => {
            const email = `${name}@stud.ntnu.no`
            const user = await createUser(name, email)
            return {
                send: () => userOperations.registerNewEmail.internalCall({
                    params: { id: user.id, site: 'OMEGAWEB' },
                    data: { email },
                }),
                to: user.email,
                answer: { verified: true, email },
                logLine: `Failed to tell the old email of user '${name}' about the change`,
            }
        },
        subject: 'E-posten din er endret',
        body: ['@stud.ntnu.no'],
        isAwaited: true,
    },
    'the notice to the old email, of one changed by the link': {
        prepare: async name => {
            const user = await createUser(name)
            const email = `${name}-ny@example.com`
            return {
                send: () => verifyEmail(user.id, email),
                to: user.email,
                answer: { id: user.id, email },
                logLine: `Failed to tell the old email of user '${name}' about the change`,
            }
        },
        subject: 'E-posten din er endret',
        body: ['-ny@example.com'],
        isAwaited: true,
    },
    'the invitation': {
        prepare: name => {
            const email = `${name}@example.com`
            return {
                send: () => outsideTests(() => userOperations.create.internalCall({
                    data: { username: name, email, firstname: 'Kari', lastname: 'Nordmann' },
                })),
                to: email,
                answer: { username: name, email },
                logLine: `Failed to send the invitation to user '${name}'`,
            }
        },
        subject: 'Invitasjon til omega.ntnu.no',
        body: ['Kari'],
        link: { path: '/verify-email', livesForHours: 3 * 24 },
        isAwaited: false,
    },
    'the link for a forgotten password': {
        prepare: async (name, site = 'OMEGAWEB') => {
            const { email } = await createUser(name)
            return {
                send: () => authOperations.accountFlows.sendResetPasswordEmail({
                    params: { site },
                    data: { email },
                    session: Session.empty(),
                }),
                to: email,
                answer: email,
                logLine: `Failed to send reset password to email '${email}'`,
            }
        },
        subject: 'Glemt passord',
        body: ['Kari'],
        link: { path: '/reset-password-form', livesForHours: 1, isOfSite: true, isMadeInOperation: true },
        isAwaited: false,
    },
    'the link that moves a Feide login': {
        prepare: async (name, site = 'OMEGAWEB') => {
            const fresh = await createUser(`${name}-fersk`, `${name}@stud.ntnu.no`)
            const target = await createUser(name)
            return {
                send: () => authOperations.sendLinkFeideAccountEmail.internalCall({
                    params: { userId: fresh.id, site },
                    data: { usernameOrEmail: name },
                }),
                to: target.email,
                answer: name,
                logLine: `Failed to send link feide account mail to user '${name}'`,
            }
        },
        subject: 'Koble Feide-innlogging til gammel bruker',
        body: ['Kari Nordmann', '@stud.ntnu.no'],
        link: { path: '/link-ow-user', livesForHours: 1, isOfSite: true },
        isAwaited: true,
    },
    'the password link of a company user, asked for on their page': {
        prepare: async name => {
            const { id, email } = await createCompanyUser(name)
            return {
                send: () => companyUserAuthOperations.sendPasswordLink.internalCall({ params: { id } }),
                to: email,
                answer: email,
            }
        },
        subject: 'Velg passord hos Contactor',
        body: ['bedt om en lenke for å velge passord'],
        link: { path: '/career/company-password', livesForHours: 3 * 24 },
        isAwaited: true,
    },
    'the password link of a new company user': {
        prepare: name => {
            const email = `${name}@example.com`
            return {
                send: () => companyUserOperations.create.internalCall({
                    params: { companyId },
                    data: { email, firstname: 'Kari', lastname: 'Nordmann', admin: false },
                }),
                to: email,
                answer: { email },
                logLine: async () => {
                    const { id } = await prisma.companyUser.findFirstOrThrow({ where: { email } })
                    return `Failed to send the password link to the new company user ${id}`
                },
            }
        },
        subject: 'Velg passord hos Contactor',
        body: ['Systempost AS'],
        link: { path: '/career/company-password', livesForHours: 3 * 24 },
        isAwaited: false,
    },
    'the password link of a company user who forgot theirs': {
        prepare: async name => {
            const { email } = await createCompanyUser(name)
            return {
                send: () => companyUserAuthOperations.accountFlows.sendResetPasswordEmail({
                    params: { site: 'CAREERS' },
                    data: { email },
                    session: Session.empty(),
                }),
                to: email,
                answer: email,
                logLine: `Failed to send reset password to email '${email}'`,
            }
        },
        subject: 'Glemt passord hos Contactor',
        body: ['trykket på «Glemt passord?»'],
        link: { path: '/career/company-password', livesForHours: 3 * 24, isMadeInOperation: true },
        isAwaited: false,
    },
    'the link to verify a new email of a company user': {
        prepare: async name => {
            const { id } = await createCompanyUser(name)
            const email = `${name}-ny@example.com`
            return {
                send: () => companyUserAuthOperations.registerNewEmail.internalCall({ params: { id }, data: { email } }),
                to: email,
                answer: { verified: false, email },
            }
        },
        subject: 'Bekreft e-post hos Contactor',
        body: ['Kari'],
        link: { path: '/career/company-verify-email', livesForHours: 8 },
        isAwaited: true,
    },
    'the notice to the old email of a company user': {
        prepare: async name => {
            const companyUser = await createCompanyUser(name)
            const email = `${name}-ny@example.com`
            return {
                send: () => verifyCompanyEmail(companyUser.id, email),
                to: companyUser.email,
                answer: { id: companyUser.id, email },
                logLine: `Failed to tell the old email of company user ${companyUser.id} about the change`,
            }
        },
        subject: 'E-posten din hos Contactor er endret',
        body: ['Kari', '-ny@example.com'],
        isAwaited: true,
    },
}

const nextName = () => `systempost-${++nameCounter}`

beforeAll(async () => {
    companyId = (await prisma.company.create({ data: { name: 'Systempost AS', description: '' } })).id
})

beforeEach(() => {
    sentMail = recordSentMail()
    logged = jest.spyOn(logger, 'error')
    jest.mocked(render).mockImplementation(async element => renderToStaticMarkup(element))
})

afterEach(() => {
    logged.mockRestore()
    jest.mocked(render).mockReset()
})

describe.each(Object.entries(sendings))('%s', (_, { prepare, subject, body, link, isAwaited }) => {
    test('is one mail from the address no one answers, and says what it is to say', async () => {
        const { send, to, answer } = await prepare(nextName())
        const makeLink = jest.spyOn(DomainContext, 'authDomainUrl').mockClear()

        expectAnswer(await send(), answer)

        await waitUntil(() => sentMail.mock.calls.length > 0)
        expect(sentMail.mock.calls).toEqual([[{ to, subject, from: 'noreply@omega.ntnu.no', html: expect.any(String) }]])
        for (const part of body) expect(sentMail.mock.calls[0][0].html).toContain(part)
        if (link) {
            expect(makeLink).toHaveBeenCalledTimes(1)
            expect(linkOfSentMail()).toEqual({
                address: `https://omega.ntnu.no${link.path}`,
                livesForHours: link.livesForHours,
            })
        }
        expect(logged).not.toHaveBeenCalled()
    })

    if (link?.isOfSite) {
        test.each([['CAREERS', '/career'], ['REVUE', '/revue']] as const)('opens on %s', async (site, basePath) => {
            const { send } = await prepare(nextName(), site)

            await send()

            await waitUntil(() => sentMail.mock.calls.length > 0)
            expect(linkOfSentMail().address).toBe(`https://omega.ntnu.no${basePath}${link.path}`)
        })
    }

    test(`is ${isAwaited ? '' : 'not '}waited for`, async () => {
        const { send } = await prepare(nextName())
        let takeMail = () => {}
        sentMail.mockImplementationOnce(() => new Promise(resolve => {
            takeMail = resolve
        }))
        let isAnswered = false

        const sending = send().then(() => {
            isAnswered = true
        })
        await waitUntil(() => sentMail.mock.calls.length > 0)
        await new Promise(resolve => setTimeout(resolve, 50))

        expect(isAnswered).toBe(!isAwaited)
        takeMail()
        await sending
    })

    /** What fails, and the error it is known by where the mail was sent from. An operation logs one it does not know. */
    const failures = {
        'the mail server does not take it': {
            fail: (error: Error) => {
                sentMail.mockRejectedValueOnce(error)
            },
            isInOperation: true,
        },
        'its html cannot be made': {
            fail: (error: Error) => {
                jest.mocked(render).mockRejectedValueOnce(error)
            },
            isInOperation: true,
        },
        ...(link ? {
            'its link cannot be made': {
                fail: (error: Error) => {
                    jest.spyOn(DomainContext, 'authDomainUrl').mockImplementationOnce(() => {
                        throw error
                    })
                },
                isInOperation: link.isMadeInOperation ?? false,
            },
        } : {}),
    }

    test.each(Object.entries(failures))('tells who is to know when %s', async (__, { fail, isInOperation }) => {
        const { send, answer, logLine } = await prepare(nextName())
        const error = new Error('It failed')
        fail(error)

        if (logLine === undefined) {
            await expect(send()).rejects.toThrow(new Smorekopp('UNKNOWN ERROR'))
            expect(logged.mock.calls).toEqual([['Unknown error:', error]])
            return
        }

        expectAnswer(await send(), answer)
        const line = typeof logLine === 'string' ? logLine : await logLine()
        await waitUntil(() => linesOf(line).length > 0)
        expect(logged.mock.calls).toEqual(isInOperation
            ? [['Unknown error:', error], [line, { error: new Smorekopp('UNKNOWN ERROR') }]]
            : [[line, { error }]])
    })
})

describe('no mail', () => {
    test('is sent to the old email when the one verified is the one the account has', async () => {
        const user = await createUser(nextName())
        const companyUser = await createCompanyUser(nextName())

        await verifyEmail(user.id, user.email)
        await verifyCompanyEmail(companyUser.id, companyUser.email)

        expect(sentMail).not.toHaveBeenCalled()
    })

    test('is sent for a forgotten password to an email no user has, which is answered as any other', async () => {
        const lookup = jest.spyOn(userOperations.readOrNull, 'internalCall')
        const email = `${nextName()}@example.com`

        expect(await authOperations.accountFlows.sendResetPasswordEmail({
            params: { site: 'OMEGAWEB' },
            data: { email },
            session: Session.empty(),
        })).toBe(email)

        await waitUntil(() => lookup.mock.results.length > 0)
        expect(await lookup.mock.results[0].value).toBeNull()
        await new Promise(resolve => setTimeout(resolve, 50))
        expect(sentMail).not.toHaveBeenCalled()
        expect(logged).not.toHaveBeenCalled()
        lookup.mockRestore()
    })
})

test('a lookup that fails for a forgotten password is logged, and answered as any other', async () => {
    const { email } = await createUser(nextName())
    const error = new Error('It failed')
    const lookup = jest.spyOn(userOperations.readOrNull, 'internalCall').mockRejectedValueOnce(error)

    expect(await authOperations.accountFlows.sendResetPasswordEmail({
        params: { site: 'OMEGAWEB' },
        data: { email },
        session: Session.empty(),
    })).toBe(email)

    await waitUntil(() => logged.mock.calls.length > 0)
    expect(logged.mock.calls).toEqual([[`Failed to send reset password to email '${email}'`, { error }]])
    expect(sentMail).not.toHaveBeenCalled()
    lookup.mockRestore()
})

describe('the notices to the guests of an event', () => {
    const event = { id: 1, kind: 'ORDINARY', name: 'Tur', infoNotificationChannelId: 1 } as const
    const guest = (email: string | null) => ({ userId: null, contact: { email }, message: 'Hei', mailBody: `Hei ${email}` })

    test('are one mail each, to those who left an address', async () => {
        await tellRegistrants(event, 'Nytt om turen', [guest('en@example.com'), guest(null), guest('to@example.com')])

        const mailTo = (to: string) => [
            { to, subject: 'Nytt om turen', from: 'noreply@omega.ntnu.no', html: `Hei ${to}` },
        ]
        expect(sentMail.mock.calls).toEqual([mailTo('en@example.com'), mailTo('to@example.com')])
    })

    test('that fail are logged in the order of the guests once all are answered, and the rest are sent', async () => {
        const [first, second] = [new Error('First'), new Error('Second')]
        const linesWhenLastFails: number[] = []
        sentMail.mockImplementation(async ({ to }) => {
            if (to === 'to@example.com') throw second
            await new Promise(resolve => setTimeout(resolve, 50))
            linesWhenLastFails.push(linesOf('Could not mail').length)
            if (to === 'en@example.com') throw first
        })

        await tellRegistrants(event, 'Nytt om turen', [
            guest('en@example.com'),
            guest('to@example.com'),
            guest('ikke-en-adresse'),
            guest('tre@example.com'),
        ])

        expect(sentMail.mock.calls.map(([{ to }]) => to)).toEqual(['en@example.com', 'to@example.com', 'tre@example.com'])
        expect(linesWhenLastFails).toEqual([0, 0])
        expect(linesOf('Unknown error:')).toEqual([['Unknown error:', second], ['Unknown error:', first]])
        expect(linesOf('Could not mail')).toEqual([
            ['Could not mail en@example.com "Nytt om turen"', { error: new Smorekopp('UNKNOWN ERROR') }],
            ['Could not mail to@example.com "Nytt om turen"', { error: new Smorekopp('UNKNOWN ERROR') }],
            ['Could not mail ikke-en-adresse "Nytt om turen"', { error: new Smorekopp('BAD DATA') }],
        ])
    })
})

/** Where the link of the one mail sent leads, and how long its token lives. */
function linkOfSentMail() {
    const [, address, token] = /href="([^"?]+)\?token=([^"&]+)"/.exec(sentMail.mock.calls[0][0].html) ?? []
    const claims = decode(token, { json: true })
    if (!claims?.exp || !claims.iat) throw new Error('The mail has no link with a token that ends')
    return { address, livesForHours: Math.round(claims.exp - claims.iat) / (60 * 60) }
}

/** What was logged on the lines that hold `text`. */
function linesOf(text: string) {
    return logged.mock.calls.filter(([message]: unknown[]) => typeof message === 'string' && message.includes(text))
}

/** A user who has not finished registering. With `feideEmail`, one a Feide login just made. */
function createUser(username: string, feideEmail?: string) {
    return prisma.user.create({
        data: {
            username,
            email: `${username}@example.com`,
            firstname: 'Kari',
            lastname: 'Nordmann',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            ...(feideEmail ? {
                createdByFeideLoginOnOmegawebNext: true,
                feideAccount: {
                    create: { id: `${username}-sub`, email: feideEmail, expiresAt: new Date(), issuedAt: new Date() },
                },
            } : {}),
        },
    })
}

function createCompanyUser(name: string) {
    return prisma.companyUser.create({
        data: { companyId, email: `${name}@example.com`, firstname: 'Kari', lastname: 'Nordmann' },
    })
}

function verifyEmail(userId: number, email: string) {
    const token = generateVerifyEmailJWT('verifyemail', userId, email, 60 * 60)
    return authOperations.accountFlows.verifyEmail({ params: { token }, session: Session.empty() })
}

function verifyCompanyEmail(companyUserId: number, email: string) {
    const token = generateVerifyEmailJWT('companyverifyemail', companyUserId, email, 60 * 60)
    return companyUserAuthOperations.accountFlows.verifyEmail({ params: { token }, session: Session.empty() })
}

/** Runs what a test run leaves out. The mail handler is the recording one still, so nothing is sent. */
async function outsideTests<Result>(run: () => Promise<Result>) {
    const environment = jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: 'development' })
    try {
        return await run()
    } finally {
        environment.restore()
    }
}

function expectAnswer(answered: unknown, answer: string | Record<string, unknown>) {
    if (typeof answer === 'string') expect(answered).toBe(answer)
    else expect(answered).toMatchObject(answer)
}
