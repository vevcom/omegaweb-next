import '@ow-server-only'
import type { MailServer } from '@/lib/smtp/types'
import type { MailSending } from './types'

/** Whether mail goes through the configured server. Without one, development sends through Ethereal. */
export const sendsThroughMailServer = process.env.NODE_ENV === 'production' || Boolean(process.env.EMAIL_SERVER)

const port = Number(process.env.EMAIL_PORT) || 587
const secure = process.env.EMAIL_SECURE === 'true'
// For the dev mail server, whose certificate is self-signed. Still encrypted, just not verified.
const allowSelfSigned = process.env.EMAIL_TLS_ALLOW_SELF_SIGNED === 'true'
// The name the server's certificate is for, when that is not the name it is reached by: our own
// mail server is reached by its in-cluster name and has the certificate of its public one.
const tlsServername = process.env.EMAIL_TLS_SERVERNAME || undefined
const tls = {
    ...(allowSelfSigned ? { rejectUnauthorized: false } : {}),
    ...(tlsServername ? { servername: tlsServername } : {}),
}

/**
 * There is no login: our mail server signs people in through the app, so the app has no password to send with. The
 * server takes the app's mail on a listener that asks for no login, see docs/developers/sending.md in
 * mail-infrastructure. This is used in production and wherever EMAIL_SERVER is set. Otherwise ethereal is used.
 */
export const mailServer: MailServer = { host: process.env.EMAIL_SERVER, port, secure, tls }

/**
 * Every number of how mail is sent to our mail server. The web and the worker each keep within them, and may share an
 * address, so they leave room for two within what Stalwart takes by default, as measured on v1.0.3: 10 mails on a
 * connection, and 5 new connections a second from one address.
 */
export const mailSending: MailSending = {
    server: {
        // nodemailer's own limits, up to ten minutes, are as long as a worker's whole tick may take.
        lostAfterSilenceMs: {
            connect: 10 * 1000,
            greeting: 10 * 1000,
            /**
             * From the greeting on, but for the answer to a mail. On an encrypted connection the whole content of a mail
             * is to be sent within it, since the socket the limit is set on does not see how far the sending has come.
             */
            step: 30 * 1000,
            /**
             * From when the whole mail is sent until the server answers that it took it. The longest, since the server
             * may look through the mail first, and one given up on may still be delivered and is sent again. A server
             * silent only here is given up before the notification is tried again, see `emailDispatch`.
             */
            answerToMail: 2 * 60 * 1000,
        },
        msBetweenConnections: 600,
        mailsPerConnection: 10,
        triesToBeGreeted: 6,
    },
    // At 10 mails a second a pool needs a new connection once a second, which leaves openings for the other.
    single: { connections: 2, mailsPerSecond: 10 },
    bulk: {
        connections: 2,
        mailsPerSecond: 10,
        beginWithinMs: 2 * 60 * 1000,
        // Few in a round, since the server may limit how many it takes, and nodemailer connects anew after each no.
        askAgain: { roundSize: 10, waitsMsWhileNoneTaken: [1000, 5000, 15 * 1000] },
    },
}
