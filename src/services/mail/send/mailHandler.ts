import '@ow-server-only'
import logger from '@/lib/logger'
import { mailSending } from '@/services/mail/send/constants'
import { openPools } from '@/services/mail/send/pools'
import { sendMailLib } from '@/services/mail/send/lib'
import type { MailPool, OutgoingMail } from '@/lib/smtp/types'
import type { MailFor, MailOutcome, MailPools, MailSending, OpenPools, SentTo } from '@/services/mail/send/types'

/** One of several mails on its way, with what has become of it so far. */
type Asked<Recipient> = { asked: MailFor<Recipient>, answer: MailOutcome }

/** Gives the pool of a purpose once the pools are open. */
type Connect = () => Promise<MailPool>

/**
 * Hands mails to the mail server, through one sender for each purpose, which has connections of its own. A sending is
 * answered once the server has taken its mails or they have failed, so what a caller writes down of a mail is true. The
 * pools queue by themselves, and nothing is kept here.
 */
export class MailHandler {
    private readonly open: () => Promise<MailPools>
    private pools: Promise<MailPools> | null = null

    /** For a mail someone waits for, which waits for none of those sent to many. */
    readonly toOne: ReturnType<typeof senderToOne>

    /** For the mails of a notification, and for one of many that are each sent by themselves. */
    readonly toMany: ReturnType<typeof senderToMany>

    /**
     * The one of the process, made when it is first asked for. It is kept on `global`, since a module that is loaded
     * again has a class of its own.
     */
    static get() {
        if (!global.mailHandler) {
            global.mailHandler = new MailHandler(mailSending, openPools)
        }

        return global.mailHandler
    }

    /** Puts a new one in the place of that, for a test. The one before is not closed. */
    static renew(sending = mailSending, open: OpenPools = openPools) {
        global.mailHandler = new MailHandler(sending, open)
        return global.mailHandler
    }

    /** Closes the one of the process, see `close`, and makes none when it was never asked for. */
    static async closeIfMade() {
        await global.mailHandler?.close()
    }

    private constructor(sending: MailSending, open: OpenPools) {
        this.open = async () => await open(sending)
        this.toOne = senderToOne(this.connectTo('single'))
        this.toMany = senderToMany(this.connectTo('bulk'), sending.bulk)
    }

    /**
     * Closes the connections to the mail server for good, for a process that is ending. One with a mail in hand is closed
     * once that is answered, and a mail still waiting for a connection fails.
     */
    async close() {
        const pools = await this.pools?.catch(() => null)
        pools?.single.close()
        pools?.bulk.close()
    }

    private connectTo(purpose: keyof MailPools): Connect {
        return async () => (await this.getPools())[purpose]
    }

    private getPools() {
        // Those that failed to open are not kept, so the next mail tries again.
        this.pools ??= this.open().catch((error: unknown) => {
            this.pools = null
            throw error
        })
        return this.pools
    }
}

function senderToOne(connect: Connect) {
    return {
        sendOrThrow: async (mail: OutgoingMail) => {
            const pool = await connect()
            const handover = await pool.handOver(mail)
            if (handover.outcome !== 'TAKEN') throw handover.error
        },
    }
}

function senderToMany(connect: Connect, { connections, beginWithinMs, askAgain }: MailSending['bulk']) {
    const { waitsMsWhileNoneTaken, roundSize: firstRoundSize } = askAgain

    /**
     * Sends mails and gives what became of each, those left in the order they are best asked for next. Those refused for
     * good are logged. Once some are taken, trying them all again would send those twice, so the ones the server may
     * take later are first tried again here, for as long as it goes on taking some and is not lost. No mail is begun
     * once `beginWithinMs` have passed since the connections were set up.
     */
    async function send<Recipient>(mails: MailFor<Recipient>[]): Promise<SentTo<Recipient>[]> {
        if (mails.length === 0) return []

        const pool = await connect()
        const giveUpAt = Date.now() + beginWithinMs
        const isInTime = () => Date.now() < giveUpAt
        const ask = (round: MailFor<Recipient>[]) => handOverAll(round, connections, pool, isInTime)

        let sent = await ask(mails)
        let roundSize = firstRoundSize
        let roundsWithNone = 0
        while (
            sent.some(isTaken) && sent.some(isLeft) && !sent.some(isAway)
            && roundsWithNone < waitsMsWhileNoneTaken.length && isInTime()
        ) {
            const waitMs = waitsMsWhileNoneTaken[roundsWithNone]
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
            const pool = await connect()
            return pool.handOver(mail)
        },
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
    pool: MailPool,
    isInTime: () => boolean,
): Promise<Asked<Recipient>[]> {
    const waiting = [...mails]
    const tried: Asked<Recipient>[] = []
    let awayInARow = 0
    const takeNext = () => (isInTime() && awayInARow < atOnce ? waiting.shift() : undefined)

    await Promise.all(Array.from({ length: Math.min(atOnce, mails.length) }, async () => {
        for (let asked = takeNext(); asked; asked = takeNext()) {
            const one = { asked, answer: await pool.handOver(asked.mail) }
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
