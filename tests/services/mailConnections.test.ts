import { afterEach, describe, expect, jest, test } from '@jest/globals'

const mail = {
    from: 'noreply@omega.ntnu.no',
    to: 'mine@example.com',
    subject: 'Hei',
    html: '<p>Hei</p>',
    unsubscribe: { url: 'https://omega.ntnu.no/varsler', comment: 'Varslingsinnstillinger' },
}

afterEach(() => {
    jest.restoreAllMocks()
})

describe('the connections to our own mail server', () => {
    const toOurServer = {
        pool: true,
        maxConnections: 2,
        maxMessages: 10,
        maxRequeues: 5,
        rateDelta: 1000,
        rateLimit: 10,
        host: 'mail.test',
        port: 587,
        secure: false,
        getSocket: expect.any(Function),
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 120_000,
    }

    test.each<{ are: string, environment: Partial<typeof process.env>, options: object }>([
        {
            are: 'encrypted by STARTTLS or not made',
            environment: { NODE_ENV: 'production', EMAIL_SERVER: 'mail.test' },
            options: { ...toOurServer, requireTLS: true },
        },
        {
            are: 'encrypted from the first byte when that is set',
            environment: { NODE_ENV: 'production', EMAIL_SERVER: 'mail.test', EMAIL_PORT: '465', EMAIL_SECURE: 'true' },
            options: { ...toOurServer, port: 465, secure: true },
        },
        {
            are: 'held to the name the certificate is for',
            environment: { NODE_ENV: 'production', EMAIL_SERVER: 'mail.test', EMAIL_TLS_SERVERNAME: 'omega.test' },
            options: { ...toOurServer, requireTLS: true, tls: { servername: 'omega.test' } },
        },
        {
            are: 'also those of development when a server is set, whose certificate may be its own',
            environment: { NODE_ENV: 'development', EMAIL_SERVER: 'mail.test', EMAIL_TLS_ALLOW_SELF_SIGNED: 'true' },
            options: { ...toOurServer, requireTLS: true, tls: { rejectUnauthorized: false } },
        },
        {
            are: 'also those of production when no server is set',
            environment: { NODE_ENV: 'production' },
            options: { ...toOurServer, host: undefined, requireTLS: true },
        },
    ])('are $are', async ({ environment, options }) => {
        const { handler, createTestAccount, made, handedOver } = await startIn(environment)
        await handler.toOne.sendOrThrow(mail)
        await handler.toMany.sendOne(mail)

        expect(made()).toEqual([options, options])
        expect(createTestAccount).not.toHaveBeenCalled()
        const { unsubscribe, ...rest } = mail
        const asGiven = { ...rest, list: { unsubscribe }, progress: expect.anything() }
        expect(handedOver()).toEqual([asGiven, asGiven])
    })
})

test('without a server, development sends through one test account, from its address, and tells where to look', async () => {
    const { handler, createTestAccount, made, handedOver, infos } = await startIn({ NODE_ENV: 'development' })
    await handler.toOne.sendOrThrow(mail)
    await handler.toMany.sendOne(mail)

    const options = {
        pool: true,
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: { user: 'test@ethereal.test', pass: 'password' },
    }
    expect(made()).toEqual([options, options])
    expect(createTestAccount).toHaveBeenCalledTimes(1)
    expect(handedOver().map(({ from }) => from)).toEqual(['test@ethereal.test', 'test@ethereal.test'])
    expect(infos.mock.calls).toEqual([['Mail preview: https://preview.test'], ['Mail preview: https://preview.test']])
})

test('a test run connects to nothing, also when a server is set, and every mail is taken', async () => {
    const { handler, createTestAccount, made } = await startIn({ NODE_ENV: 'test', EMAIL_SERVER: 'mail.test' })
    await handler.toOne.sendOrThrow(mail)

    expect(await handler.toMany.send([{ recipient: 1, mail }])).toEqual([{ recipient: 1, outcome: 'TAKEN' }])
    expect(made()).toEqual([])
    expect(createTestAccount).not.toHaveBeenCalled()
})

/** Loads the app's mail handler as it is in an environment, with connections that reach nothing and take every mail. */
async function startIn(settings: Partial<typeof process.env>) {
    jest.resetModules()
    jest.replaceProperty(process, 'env', {
        ...process.env,
        EMAIL_SERVER: undefined,
        EMAIL_PORT: undefined,
        EMAIL_SECURE: undefined,
        EMAIL_TLS_SERVERNAME: undefined,
        EMAIL_TLS_ALLOW_SELF_SIGNED: undefined,
        ...settings,
    })
    const { default: nodemailer } = await import('nodemailer')
    const { default: logger } = await import('@/lib/logger')
    const { MailHandler } = await import('@/services/mail/send/mailHandler')
    const sendMail = jest.fn<(options: Record<string, unknown>) => Promise<object>>().mockResolvedValue({})
    const createTransport = jest.spyOn(nodemailer, 'createTransport')
        .mockReturnValue(Object.assign(nodemailer.createTransport({ jsonTransport: true }), { sendMail }))
    createTransport.mockClear()
    const createTestAccount = jest.spyOn(nodemailer, 'createTestAccount').mockResolvedValue({
        user: 'test@ethereal.test',
        pass: 'password',
        smtp: { host: 'smtp.ethereal.email', port: 587, secure: false },
        imap: { host: 'imap.ethereal.email', port: 993, secure: true },
        pop3: { host: 'pop3.ethereal.email', port: 995, secure: true },
        web: 'https://ethereal.email',
    })
    jest.spyOn(nodemailer, 'getTestMessageUrl').mockReturnValue('https://preview.test')
    const infos = jest.spyOn(logger, 'info')
    const handler = MailHandler.renew()

    return {
        handler,
        createTestAccount,
        made: () => createTransport.mock.calls.map(([options]) => options),
        handedOver: () => sendMail.mock.calls.map(([options]) => options),
        infos,
    }
}
