import '@ow-server-only'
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

// There is no login: our mail server signs people in through the app, so the app has no password to
// send with. The server takes the app's mail on a listener that asks for no login, see
// docs/developers/sending.md in mail-infrastructure.
// This configuration is used in production and wherever EMAIL_SERVER is set. Otherwise ethereal is used.
export const transportOptions = (maxConnections: number): SMTPPool.Options => ({
    pool: true,
    maxConnections,
    host: process.env.EMAIL_SERVER,
    port,
    secure,
    // Only STARTTLS on non-implicit-TLS ports - secure:true (465) already encrypts from connect.
    ...(secure ? {} : { requireTLS: true }),
    ...(Object.keys(tls).length > 0 ? { tls } : {}),
})

/** How many connections to the mail server each process may have for single mails and for those sent to many. */
export const MAX_CONNECTIONS = { single: 5, bulk: 15 } as const

/**
 * How those of several mails that the mail server would not take yet are tried again, in rounds. Few are tried at
 * once and in a round, since the server may limit how many it takes, and nodemailer makes a new connection after each no.
 */
export const bulkMailRetry = {
    /** The wait before a round, by how many rounds in a row the server has taken none. After the last it is left. */
    waitsMs: [1000, 5000, 15 * 1000],
    atOnce: 5,
    /** How many are tried in a round, doubled for as long as the server takes them all. */
    roundSize: 10,
    /**
     * How long a call goes on beginning mails. Those begun last still take their time, and are to be done before the
     * `staleClaimMinutes` of a notification have passed, after which another worker may send it too.
     */
    maxMs: 2 * 60 * 1000,
}
