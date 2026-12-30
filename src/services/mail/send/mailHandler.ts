import '@ow-server-only'
import logger from '@/lib/logger'
import { mailSending } from '@/services/mail/send/constants'
import { openPools } from '@/services/mail/send/pools'
import { sendMailLib } from '@/services/mail/send/lib'
import type { MailPool, OutgoingMail } from '@/lib/smtp/types'
import type { MailFor, MailOutcome, MailPools, MailSending, OpenPools, Round, SentTo } from '@/services/mail/send/types'

type Asked<Recipient> = { asked: MailFor<Recipient>, answer: MailOutcome }

type ConnectToPool = () => Promise<MailPool>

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

    /** Also for one of many that are each sent by themselves. */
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

    /** For a test. The one before is not closed. */
    static renew(sending = mailSending, open: OpenPools = openPools) {
        global.mailHandler = new MailHandler(sending, open)
        return global.mailHandler
    }

    static async closeIfMade() {
        await global.mailHandler?.close()
    }

    private constructor(sending: MailSending, open: OpenPools) {
        this.open = async () => await open(sending)
        this.toOne = senderToOne(this.connectTo('single'))
        this.toMany = senderToMany(this.connectTo('bulk'), sending.bulk)
    }

    /** For a process that is ending, see `close` of `MailPool`. */
    async close() {
        const pools = await this.pools?.catch(() => null)
        pools?.single.close()
        pools?.bulk.close()
    }

    private connectTo(purpose: keyof MailPools): ConnectToPool {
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

function senderToOne(connect: ConnectToPool) {
    return {
        sendOrThrow: async (mail: OutgoingMail) => {
            const pool = await connect()
            const handover = await pool.handOver(mail)
            if (handover.outcome !== 'TAKEN') throw handover.error
        },
    }
}

function senderToMany(connect: ConnectToPool, { connections, beginWithinMs, askAgain }: MailSending['bulk']) {
    /**
     * Gives what became of each, those left in the order they are best asked for next. Once some are taken, trying them
     * all again would send those twice, so the ones the server may take later are first tried again here.
     */
    async function send<Recipient>(mails: MailFor<Recipient>[]): Promise<SentTo<Recipient>[]> {
        if (mails.length === 0) return []

        const pool = await connect()
        const giveUpAt = Date.now() + beginWithinMs
        const mayBegin = () => Date.now() < giveUpAt
        const ask = (round: MailFor<Recipient>[]) => askInTurn(pool, round, { atOnce: connections, mayBegin })

        let sent = await ask(mails)
        let round: Round = { size: askAgain.roundSize, noneTakenInARow: 0 }
        while (isWorthAskingAgain(sent) && round.noneTakenInARow < askAgain.waitsMsWhileNoneTaken.length && mayBegin()) {
            const waitMs = askAgain.waitsMsWhileNoneTaken[round.noneTakenInARow]
            await new Promise(resolve => setTimeout(resolve, waitMs))
            const left = sent.filter(isLeft)
            const askedAgain = await ask(left.slice(0, round.size).map(({ asked }) => asked))
            // Those asked go behind those who wait, so that a few full mailboxes do not stand in the way.
            sent = [...sent.filter(one => !isLeft(one)), ...left.slice(round.size), ...askedAgain]
            round = sendMailLib.roundAfter(round, askedAgain.map(({ answer }) => answer), askAgain)
        }

        logRefused(sent)
        return sent.map(({ asked: { recipient }, answer }) => ({ recipient, ...answer }))
    }

    return {
        send,
        sendOne: async (mail: OutgoingMail) => {
            const pool = await connect()
            return pool.handOver(mail)
        },
    }
}

/**
 * When `atOnce` in a row find the server away, the rest are not asked for, since each could wait out its silence. Those
 * not asked for come first.
 */
async function askInTurn<Recipient>(
    pool: MailPool,
    mails: MailFor<Recipient>[],
    { atOnce, mayBegin }: { atOnce: number, mayBegin: () => boolean },
): Promise<Asked<Recipient>[]> {
    const waiting = [...mails]
    const answered: Asked<Recipient>[] = []
    let awayInARow = 0
    const takeNext = () => (mayBegin() && awayInARow < atOnce ? waiting.shift() : undefined)

    await Promise.all(Array.from({ length: Math.min(atOnce, mails.length) }, async () => {
        for (let asked = takeNext(); asked; asked = takeNext()) {
            const one = { asked, answer: await pool.handOver(asked.mail) }
            awayInARow = foundServerAway(one) ? awayInARow + 1 : 0
            answered.push(one)
        }
    }))

    return [...waiting.map((asked): Asked<Recipient> => ({ asked, answer: { outcome: 'NOT_ASKED' } })), ...answered]
}

function isWorthAskingAgain(sent: { answer: MailOutcome }[]) {
    return sent.some(isTaken) && sent.some(isLeft) && !sent.some(foundServerAway)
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

function foundServerAway({ answer }: { answer: MailOutcome }) {
    return answer.outcome === 'UNREACHED' || answer.outcome === 'LOST'
}
