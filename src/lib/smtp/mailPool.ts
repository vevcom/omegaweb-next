import '@ow-server-only'
import logger from '@/lib/logger'
import nodemailer from 'nodemailer'
import type { Handover, MailPool, OutgoingMail } from './types'
import type {
    MailMessage,
    SMTPPoolSentMessageInfo,
    TestAccount,
    Transporter as MailTransporter,
} from 'nodemailer'
import type SMTPPool from 'nodemailer/lib/smtp-pool'

type Transporter = MailTransporter<SMTPPoolSentMessageInfo>

/** Goes with a mail to nodemailer, where `noteFirstByte` sets it. */
class Progress {
    hasBegun = false
}

/**
 * A pool of nodemailer's, which tells what became of each mail.
 *
 * @param testAccount - Ethereal only accepts its test account's address as sender, so a mail sent through it goes out
 * from that. Our own mail server asks for no login and takes every sender, so there the mail keeps its own.
 */
export function mailPoolOf(options: SMTPPool.Options, testAccount: TestAccount | null): MailPool {
    const transporter = transporterOf(options)
    return {
        handOver: mail => handOver(transporter, mail, testAccount),
        close: () => transporter.close(),
    }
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
