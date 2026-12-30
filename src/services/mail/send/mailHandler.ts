import '@ow-server-only'
import logger from '@/lib/logger'
import { bulkMailRetry, MAX_CONNECTIONS, transportOptions } from '@/services/mail/send/constants'
import nodemailer from 'nodemailer'
import type {
    MailMessage,
    SMTPPoolSentMessageInfo,
    TestAccount,
    Transporter as MailTransporter,
} from 'nodemailer'
import type Mail from 'nodemailer/lib/mailer'
import type SMTPPool from 'nodemailer/lib/smtp-pool'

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
 * `NOT_NOW` is one the server answered that it may take later. `UNREACHED` is one the server does not have, since it
 * could not be reached or was lost before the first byte of the mail was sent. `LOST` is one it may have.
 */
type Failure = 'REFUSED' | 'NOT_NOW' | 'UNREACHED' | 'LOST'

type NotTaken = { error: unknown, failure: Failure }

/** One not taken and not refused for good. One that was not tried has no failure. */
type Left = { mail: Mail.Options } & Partial<NotTaken>

/** Goes with a mail to nodemailer, where `noteFirstByte` sets it. */
class Progress {
    hasBegun = false
}

export type BulkAnswer = {
    taken: number,
    refused: number,
    /** Those not taken, with the reason for the first of them. */
    notNow: Mail.Options[],
    reason?: unknown,
    /** How many of those the server may have all the same, since it was lost once they were on their way. */
    lost: number,
    /** Whether the server was not there for any of them, so it has none and has said nothing of them. */
    isAway: boolean,
}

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
        const notTaken = await handOver(single, mail, testAccount)
        if (notTaken) throw notTaken.error
    }

    /**
     * Sends mails and gives how many the server took, how many it refused for good, which is logged, and those it has
     * not taken yet. Once some are taken, trying them all again would send those twice, so the ones the server may take
     * later are first tried again here, for as long as it goes on taking some and is not lost. No mail is begun once
     * `maxMs` of `bulkMailRetry` have passed.
     */
    async sendBulkMail(mails: Mail.Options[]): Promise<BulkAnswer> {
        if (isTest || mails.length === 0) return { taken: mails.length, refused: 0, lost: 0, isAway: false, notNow: [] }

        const { waitsMs, maxMs } = bulkMailRetry
        const { bulk, testAccount } = await this.getSetup()
        const giveUpAt = Date.now() + maxMs
        const send = (mail: Mail.Options) => handOver(bulk, mail, testAccount)
        const isInTime = () => Date.now() < giveUpAt

        let { taken, refused, left } = await handOverAll(mails, MAX_CONNECTIONS.bulk, send, isInTime)
        let roundSize = bulkMailRetry.roundSize
        let roundsWithNone = 0
        while (
            taken > 0 && left.length > 0 && !left.some(isAway)
            && roundsWithNone < waitsMs.length && isInTime()
        ) {
            const waitMs = waitsMs[roundsWithNone]
            await new Promise(resolve => setTimeout(resolve, waitMs))
            const round = left.slice(0, roundSize).map(({ mail }) => mail)
            const retried = await handOverAll(round, MAX_CONNECTIONS.bulk, send, isInTime)
            taken += retried.taken
            refused = [...refused, ...retried.refused]
            // Those tried go behind those who wait, so that a few full mailboxes do not stand in the way.
            left = [...left.slice(roundSize), ...retried.left]
            roundsWithNone = retried.taken > 0 ? 0 : roundsWithNone + 1
            roundSize = retried.taken === round.length ? roundSize * 2 : bulkMailRetry.roundSize
        }

        if (refused.length > 0) {
            logger.error(`The mail server refused ${refused.length} of ${mails.length} mails for good`, {
                // Enough to tell a few bad addresses from a server that wrongly refuses them all.
                errors: refused.slice(0, 10).map(({ error }) => error),
            })
        }
        const lost = left.filter(({ failure }) => failure === 'LOST').length
        return {
            taken,
            refused: refused.length,
            lost,
            isAway: taken + lost === 0 && left.some(isAway),
            notNow: left.map(({ mail }) => mail),
            reason: left.find(({ error }) => error)?.error,
        }
    }

    /**
     * Closes the connections to the mail server for good, for a process that is ending. One with a mail in hand is closed
     * once that is answered, and a mail still waiting for a connection fails.
     */
    async close() {
        const setup = await this.setup?.catch(() => null)
        setup?.single.close()
        setup?.bulk.close()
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
            single: transporterOf(transportOptions(MAX_CONNECTIONS.single)),
            bulk: transporterOf(transportOptions(MAX_CONNECTIONS.bulk)),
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
    return { single: transporterOf(options), bulk: transporterOf(options), testAccount }
}

function transporterOf(options: SMTPPool.Options): Transporter {
    const transporter = nodemailer.createTransport(options)
    transporter.use('stream', noteFirstByte)
    return transporter
}

/**
 * nodemailer starts the stream of a mail's content once the server has answered that it may come. Its errors do not
 * tell a server that went away before that from one that went away after, so it is noted here.
 */
function noteFirstByte({ data, message }: MailMessage<SMTPPoolSentMessageInfo>, done: () => void) {
    const progress = 'progress' in data ? data.progress : undefined
    message.processFunc(content => content.once('resume', () => {
        if (progress instanceof Progress) progress.hasBegun = true
    }))
    done()
}

/** @returns What became of a mail that was not taken, and null for one that was. */
async function handOver(
    transporter: Transporter,
    mail: Mail.Options,
    testAccount: TestAccount | null,
): Promise<NotTaken | null> {
    const progress = new Progress()
    const mailWithProgress = { ...mail, from: testAccount?.user ?? mail.from, progress }
    try {
        const response = await transporter.sendMail(mailWithProgress)
        logger.debug('Mail sent.', { response })
        if (testAccount) logger.info(`Mail preview: ${nodemailer.getTestMessageUrl(response)}`)
        return null
    } catch (error) {
        return { error, failure: failureOf(error, progress) }
    }
}

/**
 * Hands over mails, `atOnce` of them at a time and for as long as `isInTime`, and gives what became of them. When
 * `atOnce` in a row find the server away, the rest are not tried either, since each could wait out its silence. Those
 * not tried come first among those left.
 */
async function handOverAll(
    mails: Mail.Options[],
    atOnce: number,
    send: (mail: Mail.Options) => Promise<NotTaken | null>,
    isInTime: () => boolean,
) {
    const waiting = [...mails]
    const failures: (NotTaken & { mail: Mail.Options })[] = []
    let awayInARow = 0
    const takeNext = () => (isInTime() && awayInARow < atOnce ? waiting.shift() : undefined)

    await Promise.all(Array.from({ length: Math.min(atOnce, mails.length) }, async () => {
        for (let mail = takeNext(); mail; mail = takeNext()) {
            const notTaken = await send(mail)
            awayInARow = notTaken && isAway(notTaken) ? awayInARow + 1 : 0
            if (notTaken) failures.push({ mail, ...notTaken })
        }
    }))

    const left: Left[] = [
        ...waiting.map(mail => ({ mail })),
        ...failures.filter(({ failure }) => failure !== 'REFUSED'),
    ]
    return {
        taken: mails.length - waiting.length - failures.length,
        refused: failures.filter(({ failure }) => failure === 'REFUSED'),
        left,
    }
}

/** Whether the server was not there, or went away. */
function isAway({ failure }: Partial<NotTaken>) {
    return failure === 'UNREACHED' || failure === 'LOST'
}

/** nodemailer gives EENVELOPE and EMESSAGE for a no to the mail itself, and `responseCode` for any answer of the server. */
function failureOf(error: unknown, { hasBegun }: Progress): Failure {
    const withoutAnswer = hasBegun ? 'LOST' : 'UNREACHED'
    if (typeof error !== 'object' || error === null) return withoutAnswer

    const code = 'code' in error ? error.code : undefined
    const answer = 'responseCode' in error && typeof error.responseCode === 'number' ? error.responseCode : undefined
    const isTemporary = answer !== undefined && answer < 500
    if ((code === 'EENVELOPE' || code === 'EMESSAGE') && !isTemporary) return 'REFUSED'
    return answer === undefined ? withoutAnswer : 'NOT_NOW'
}
