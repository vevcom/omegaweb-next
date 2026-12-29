import '@ow-server-only'
import { openConnectionWithin } from './openConnection'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import type SMTPPool from 'nodemailer/lib/smtp-pool'

/** Omega's sender for mail no one is meant to answer, on Omega's mail domain. */
export const defaultNotificationAlias = () => `noreply@${DomainContext.mailDomainOf(Site.root)}`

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
 * How long the mail server may be silent, after which the mail in hand counts as lost. nodemailer's own limits, up to
 * ten minutes, are as long as a worker's whole tick may take.
 */
export const mailTimeouts = {
    /** To look it up and connect. */
    connect: 10 * 1000,
    greeting: 10 * 1000,
    /**
     * From the greeting on, but for the answer to a mail. On an encrypted connection the whole content of a mail is to
     * be sent within it, since the socket the limit is set on does not see how far the sending has come.
     */
    step: 30 * 1000,
    /**
     * From when the whole mail is sent until the server answers that it took it. The longest, since the server may look
     * through the mail first, and one given up on may still be delivered and is sent again. A server silent
     * only here is given up within the `staleClaimMinutes` of a notification. See `maxMs` of `bulkMailRetry` for one
     * that is slow at every step.
     */
    answerToMail: 2 * 60 * 1000,
}

/**
 * Stalwart takes 5 new connections a second from one address, which the web and the worker may share. So each of them
 * opens no more than 2 in any second.
 */
const MS_BETWEEN_CONNECTIONS = 600

/** One for the process: its pools keep the pace together. */
const openConnection = openConnectionWithin(mailTimeouts, MS_BETWEEN_CONNECTIONS)

// There is no login: our mail server signs people in through the app, so the app has no password to
// send with. The server takes the app's mail on a listener that asks for no login, see
// docs/developers/sending.md in mail-infrastructure.
// This configuration is used in production and wherever EMAIL_SERVER is set. Otherwise ethereal is used.
export const transportOptions = (maxConnections: number): SMTPPool.Options => ({
    pool: true,
    maxConnections,
    // Stalwart takes 10 mails on a connection. This limit and that of connections are its own defaults, as measured on
    // v1.0.3. At 10 mails a second a pool needs a new connection once a second, which leaves openings for the other.
    maxMessages: 10,
    rateDelta: 1000,
    rateLimit: 10,
    host: process.env.EMAIL_SERVER,
    port,
    secure,
    getSocket: openConnection,
    connectionTimeout: mailTimeouts.connect,
    greetingTimeout: mailTimeouts.greeting,
    // nodemailer's one limit for the rest, so the longest. The shorter one is kept by `openConnectionWithin`.
    socketTimeout: mailTimeouts.answerToMail,
    // Only STARTTLS on non-implicit-TLS ports - secure:true (465) already encrypts from connect.
    ...(secure ? {} : { requireTLS: true }),
    ...(Object.keys(tls).length > 0 ? { tls } : {}),
})

/** How many connections to the mail server each process may have for single mails and for those sent to many. */
export const MAX_CONNECTIONS = { single: 2, bulk: 2 } as const

/**
 * How those of several mails that the mail server would not take yet are tried again, in rounds. Few are tried in a
 * round, since the server may limit how many it takes, and nodemailer makes a new connection after each no.
 */
export const bulkMailRetry = {
    /** The wait before a round, by how many rounds in a row the server has taken none. After the last it is left. */
    waitsMs: [1000, 5000, 15 * 1000],
    /** How many are tried in a round, doubled for as long as the server takes them all. */
    roundSize: 10,
    /**
     * How long a call goes on beginning mails. Those begun last still take their time. When the server is
     * slow at every step, the call can outlast the `staleClaimMinutes` of a notification, after which another worker
     * could send it too. That is safe because there is one worker (deploy/base/worker.yaml), which awaits the call
     * before it claims anything again.
     */
    maxMs: 2 * 60 * 1000,
}
