import '@ow-server-only'
import logger from '@/lib/logger'
import { bulkMailRetry, MAX_CONNECTIONS, transportOptions } from '@/services/mail/send/constants'
import { sendMailLib } from '@/services/mail/send/lib'
import nodemailer from 'nodemailer'
import type {
    MailMessage,
    SMTPPoolSentMessageInfo,
    TestAccount,
    Transporter as MailTransporter,
} from 'nodemailer'
import type { Handover, OutgoingMail } from '@/lib/smtp/types'
import type { MailFor, MailOutcome, SentTo } from '@/services/mail/send/types'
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

/** Asks the mail server to take a mail. */
type HandOver = (mail: OutgoingMail) => Promise<Handover>

/** One of several mails on its way, with what has become of it so far. */
type Asked<Recipient> = { asked: MailFor<Recipient>, answer: MailOutcome }

/** Gives the way to hand over a mail once the connections of a purpose are set up. */
type Connect = () => Promise<HandOver>

type BulkNumbers = typeof bulkMailRetry & { atOnce: number }

/** Goes with a mail to nodemailer, where `noteFirstByte` sets it. */
class Progress {
    hasBegun = false
}

/**
 * Hands mails to the mail server, through one sender for each purpose, which has connections of its own. A sending is
 * answered once the server has taken its mails or they have failed, so what a caller writes down of a mail is true. The
 * transporters queue by themselves, and nothing is kept here.
 */
export class MailHandler {
    private setup: Promise<Setup> | null = null

    /** For a mail someone waits for, which waits for none of those sent to many. */
    readonly toOne = senderToOne(this.connectTo('single'))

    /** For the mails of a notification, and for one of many that are each sent by themselves. */
    readonly toMany = senderToMany(this.connectTo('bulk'), { ...bulkMailRetry, atOnce: MAX_CONNECTIONS.bulk })

    /**
     * The one of the process, made when it is first asked for. It is kept on `global`, since a module that is loaded
     * again has a class of its own.
     */
    static get() {
        if (!global.mailHandler) {
            global.mailHandler = new MailHandler()
        }

        return global.mailHandler
    }

    /** Puts a new one in the place of that, for a test. The one before is not closed. */
    static renew() {
        global.mailHandler = new MailHandler()
        return global.mailHandler
    }

    /** Closes the one of the process, see `close`, and makes none when it was never asked for. */
    static async closeIfMade() {
        await global.mailHandler?.close()
    }

    private constructor() {}

    /**
     * Closes the connections to the mail server for good, for a process that is ending. One with a mail in hand is closed
     * once that is answered, and a mail still waiting for a connection fails.
     */
    async close() {
        const setup = await this.setup?.catch(() => null)
        setup?.single.close()
        setup?.bulk.close()
    }

    private connectTo(connections: 'single' | 'bulk'): Connect {
        return async () => {
            if (isTest) return () => Promise.resolve({ outcome: 'TAKEN' })

            const setup = await this.getSetup()
            return mail => handOver(setup[connections], mail, setup.testAccount)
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

function senderToOne(connect: Connect) {
    return {
        /** Rejects when the mail is not taken. */
        send: async (mail: OutgoingMail) => {
            const handOverOne = await connect()
            const handover = await handOverOne(mail)
            if (handover.outcome !== 'TAKEN') throw handover.error
        },
    }
}

function senderToMany(connect: Connect, { waitsMs, roundSize: firstRoundSize, maxMs, atOnce }: BulkNumbers) {
    /**
     * Sends mails and gives what became of each, those left in the order they are best asked for next. Those refused for
     * good are logged. Once some are taken, trying them all again would send those twice, so the ones the server may
     * take later are first tried again here, for as long as it goes on taking some and is not lost. No mail is begun
     * once `maxMs` have passed since the connections were set up.
     */
    async function send<Recipient>(mails: MailFor<Recipient>[]): Promise<SentTo<Recipient>[]> {
        if (mails.length === 0) return []

        const handOverOne = await connect()
        const giveUpAt = Date.now() + maxMs
        const isInTime = () => Date.now() < giveUpAt
        const ask = (round: MailFor<Recipient>[]) => handOverAll(round, atOnce, handOverOne, isInTime)

        let sent = await ask(mails)
        let roundSize = firstRoundSize
        let roundsWithNone = 0
        while (
            sent.some(isTaken) && sent.some(isLeft) && !sent.some(isAway)
            && roundsWithNone < waitsMs.length && isInTime()
        ) {
            const waitMs = waitsMs[roundsWithNone]
            await new Promise(resolve => setTimeout(resolve, waitMs))
            const left = sent.filter(isLeft)
            const retried = await ask(left.slice(0, roundSize).map(({ asked }) => asked))
            // Those tried go behind those who wait, so that a few full mailboxes do not stand in the way.
            sent = [...sent.filter(one => !isLeft(one)), ...left.slice(roundSize), ...retried]
            roundsWithNone = retried.some(isTaken) ? 0 : roundsWithNone + 1
            roundSize = retried.every(isTaken) ? roundSize * 2 : firstRoundSize
        }

        logRefused(sent)
        return sent.map(({ asked: { recipient }, answer }) => ({ recipient, ...answer }))
    }

    return {
        send,
        /** Sends one of them by itself, asked for once, and gives what became of it. */
        sendOne: async (mail: OutgoingMail) => {
            const handOverOne = await connect()
            return handOverOne(mail)
        },
    }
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

async function handOver(
    transporter: Transporter,
    { unsubscribe, ...mail }: OutgoingMail,
    testAccount: TestAccount | null,
): Promise<Handover> {
    const progress = new Progress()
    const mailWithProgress = {
        ...mail,
        from: testAccount?.user ?? mail.from,
        ...(unsubscribe ? { list: { unsubscribe } } : {}),
        progress,
    }
    try {
        const response = await transporter.sendMail(mailWithProgress)
        logger.debug('Mail sent.', { response })
        if (testAccount) logger.info(`Mail preview: ${nodemailer.getTestMessageUrl(response)}`)
        return { outcome: 'TAKEN' }
    } catch (error) {
        return { outcome: failureOf(error, progress), error }
    }
}

/**
 * Hands over mails, `atOnce` of them at a time and for as long as `isInTime`, and gives what became of each. When
 * `atOnce` in a row find the server away, the rest are not tried either, since each could wait out its silence. Those
 * not tried come first.
 */
async function handOverAll<Recipient>(
    mails: MailFor<Recipient>[],
    atOnce: number,
    handOverOne: HandOver,
    isInTime: () => boolean,
): Promise<Asked<Recipient>[]> {
    const waiting = [...mails]
    const tried: Asked<Recipient>[] = []
    let awayInARow = 0
    const takeNext = () => (isInTime() && awayInARow < atOnce ? waiting.shift() : undefined)

    await Promise.all(Array.from({ length: Math.min(atOnce, mails.length) }, async () => {
        for (let asked = takeNext(); asked; asked = takeNext()) {
            const one = { asked, answer: await handOverOne(asked.mail) }
            awayInARow = isAway(one) ? awayInARow + 1 : 0
            tried.push(one)
        }
    }))

    return [...waiting.map((asked): Asked<Recipient> => ({ asked, answer: { outcome: 'NOT_ASKED' } })), ...tried]
}

function logRefused(sent: { answer: MailOutcome }[]) {
    const errors = sent.flatMap(({ answer }) => (answer.outcome === 'REFUSED' ? [answer.error] : []))
    if (errors.length === 0) return
    logger.error(`The mail server refused ${errors.length} of ${sent.length} mails for good`, {
        // Enough to tell a few bad addresses from a server that wrongly refuses them all.
        errors: errors.slice(0, 10),
    })
}

function isTaken({ answer }: { answer: MailOutcome }) {
    return answer.outcome === 'TAKEN'
}

function isLeft({ answer }: { answer: MailOutcome }) {
    return sendMailLib.isLeft(answer)
}

/** Whether the server was not there, or went away. */
function isAway({ answer }: { answer: MailOutcome }) {
    return answer.outcome === 'UNREACHED' || answer.outcome === 'LOST'
}

/** nodemailer gives EENVELOPE and EMESSAGE for a no to the mail itself, and `responseCode` for any answer of the server. */
function failureOf(error: unknown, { hasBegun }: Progress): Exclude<Handover['outcome'], 'TAKEN'> {
    const withoutAnswer = hasBegun ? 'LOST' : 'UNREACHED'
    if (typeof error !== 'object' || error === null) return withoutAnswer

    const code = 'code' in error ? error.code : undefined
    const answer = 'responseCode' in error && typeof error.responseCode === 'number' ? error.responseCode : undefined
    const isTemporary = answer !== undefined && answer < 500
    if ((code === 'EENVELOPE' || code === 'EMESSAGE') && !isTemporary) return 'REFUSED'
    return answer === undefined ? withoutAnswer : 'NOT_NOW'
}
