import '@ow-server-only'
import logger from '@/lib/logger'
import { bulkMailRetry, MAX_CONNECTIONS, transportOptions } from '@/services/mail/send/constants'
import nodemailer from 'nodemailer'
import type { SMTPPoolSentMessageInfo, TestAccount, Transporter as MailTransporter } from 'nodemailer'
import type Mail from 'nodemailer/lib/mailer'

const isProd = process.env.NODE_ENV === 'production'
const isTest = process.env.NODE_ENV === 'test'
// A configured server is used in every environment. Without one, development sends through Ethereal.
const hasConfiguredServer = Boolean(process.env.EMAIL_SERVER)

type Transporter = MailTransporter<SMTPPoolSentMessageInfo>

type Setup = {
    single: Transporter,
    bulk: Transporter,
    /**
     * Ethereal only accepts its test account's address as sender, so a mail sent through it goes out from that.
     * Our own mail server asks for no login and takes every sender, so there the mail keeps its own.
     */
    testAccount: TestAccount | null,
}

/**
 * What became of a mail that was not taken. `REFUSED` is for good, such as for an address that does not exist.
 * `NOT_NOW` is a mail the server is known not to have and may take later. `LOST` is one it may have.
 */
type Failure = 'REFUSED' | 'NOT_NOW' | 'LOST'

type BulkAnswer = { taken: number, refused: number, notNow: Mail.Options[], reason?: unknown }

/**
 * Hands mails to the mail server. A call answers once the server has taken its mails or they have failed, so
 * what a caller writes down of a mail is true. The transporters queue by themselves, and nothing is kept here.
 */
class MailHandler {
    private setup: Promise<Setup> | null = null

    /** Sends one mail, which waits for none of those sent by sendBulkMail. */
    async sendSingleMail(mail: Mail.Options) {
        if (isTest) return

        const { single, testAccount } = await this.getSetup()
        await handOver(single, mail, testAccount)
    }

    /**
     * Sends mails and gives how many the server took, how many it refused for good, which is logged, and those it has
     * not taken yet, with the server's reason for the first of them. Once some are taken, trying them all again would
     * send those twice, so the ones the server may take later are first tried again here, for as long as it goes on
     * taking some. No mail is begun once `maxMs` of `bulkMailRetry` have passed. It throws when the server is lost on
     * the way.
     */
    async sendBulkMail(mails: Mail.Options[]): Promise<BulkAnswer> {
        if (isTest || mails.length === 0) return { taken: mails.length, refused: 0, notNow: [] }

        const { waitsMs, atOnce, maxMs } = bulkMailRetry
        const { bulk, testAccount } = await this.getSetup()
        const giveUpAt = Date.now() + maxMs
        const send = (mail: Mail.Options) => handOver(bulk, mail, testAccount)
        const isInTime = () => Date.now() < giveUpAt

        let { taken, refused, notNow, lost } = await handOverAll(mails, MAX_CONNECTIONS.bulk, send, isInTime)
        let roundSize = bulkMailRetry.roundSize
        let roundsWithNone = 0
        while (
            taken > 0 && notNow.length > 0 && lost.length === 0
            && roundsWithNone < waitsMs.length && isInTime()
        ) {
            const waitMs = waitsMs[roundsWithNone]
            await new Promise(resolve => setTimeout(resolve, waitMs))
            const round = notNow.slice(0, roundSize).map(({ mail }) => mail)
            const retried = await handOverAll(round, atOnce, send, isInTime)
            taken += retried.taken
            refused = [...refused, ...retried.refused]
            // Those tried go behind those who wait, so that a few full mailboxes do not stand in the way.
            notNow = [...notNow.slice(roundSize), ...retried.notNow]
            lost = retried.lost
            roundsWithNone = retried.taken > 0 ? 0 : roundsWithNone + 1
            roundSize = retried.taken === round.length ? roundSize * 2 : bulkMailRetry.roundSize
        }

        if (refused.length > 0) {
            logger.error(`The mail server refused ${refused.length} of ${mails.length} mails for good`, {
                // Enough to tell a few bad addresses from a server that wrongly refuses them all.
                errors: refused.slice(0, 10).map(({ error }) => error),
            })
        }
        if (lost.length > 0) throw lost[0].error
        return {
            taken,
            refused: refused.length,
            notNow: notNow.map(({ mail }) => mail),
            reason: notNow.find(({ error }) => error)?.error,
        }
    }

    private getSetup() {
        // One that failed is not kept, so the next mail tries again.
        this.setup ??= setUp().catch((error: unknown) => {
            this.setup = null
            throw error
        })
        return this.setup
    }
}

export function mailHandlerSingleton() {
    return new MailHandler()
}

export function getMailHandler() {
    if (!global.mailHandler) {
        global.mailHandler = mailHandlerSingleton()
    }

    return global.mailHandler
}

async function setUp(): Promise<Setup> {
    if (isProd || hasConfiguredServer) {
        logger.debug(`Email setup against ${process.env.EMAIL_SERVER}.`)
        return {
            single: nodemailer.createTransport(transportOptions(MAX_CONNECTIONS.single)),
            bulk: nodemailer.createTransport(transportOptions(MAX_CONNECTIONS.bulk)),
            testAccount: null,
        }
    }

    const testAccount = await nodemailer.createTestAccount()
    const options = {
        pool: true,
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
            user: testAccount.user, // generated ethereal user
            pass: testAccount.pass // generated ethereal password
        }
    } as const
    logger.debug('Email setup for development.', { testAccount })
    return { single: nodemailer.createTransport(options), bulk: nodemailer.createTransport(options), testAccount }
}

async function handOver(transporter: Transporter, mail: Mail.Options, testAccount: TestAccount | null) {
    const response = await transporter.sendMail({ ...mail, from: testAccount?.user ?? mail.from })
    logger.debug('Mail sent.', { response })
    if (testAccount) logger.info(`Mail preview: ${nodemailer.getTestMessageUrl(response)}`)
}

/**
 * Hands over mails, `atOnce` of them at a time and for as long as `isInTime`, and gives what became of them. Those not
 * begun by then are among the ones the server may take later.
 */
async function handOverAll(
    mails: Mail.Options[],
    atOnce: number,
    send: (mail: Mail.Options) => Promise<void>,
    isInTime: () => boolean,
) {
    const waiting = [...mails]
    const failures: { mail: Mail.Options, error: unknown, failure: Failure }[] = []
    const takeNext = () => (isInTime() ? waiting.shift() : undefined)

    await Promise.all(Array.from({ length: Math.min(atOnce, mails.length) }, async () => {
        for (let mail = takeNext(); mail; mail = takeNext()) {
            try {
                await send(mail)
            } catch (error) {
                failures.push({ mail, error, failure: failureOf(error) })
            }
        }
    }))

    const those = (wanted: Failure) => failures.filter(({ failure }) => failure === wanted)
    return {
        taken: mails.length - waiting.length - failures.length,
        refused: those('REFUSED'),
        notNow: [...waiting.map(mail => ({ mail, error: undefined })), ...those('NOT_NOW')],
        lost: those('LOST'),
    }
}

/** nodemailer gives EENVELOPE and EMESSAGE for a no to the mail itself, and `responseCode` for any answer of the server. */
function failureOf(error: unknown): Failure {
    if (typeof error !== 'object' || error === null) return 'LOST'

    const code = 'code' in error ? error.code : undefined
    const answer = 'responseCode' in error && typeof error.responseCode === 'number' ? error.responseCode : undefined
    const isTemporary = answer !== undefined && answer < 500
    if ((code === 'EENVELOPE' || code === 'EMESSAGE') && !isTemporary) return 'REFUSED'
    return answer === undefined ? 'LOST' : 'NOT_NOW'
}
