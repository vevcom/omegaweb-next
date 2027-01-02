import type { Awaitable } from '@/lib/awaitable'

/** To one address alone, since a mail to several counts as sent when one of them is accepted. */
export type OutgoingMail = {
    from: string,
    to: string,
    subject: string,
    html: string,
    unsubscribe?: { url: string, comment: string },
}

/**
 * What became of a mail the mail server was asked to take. `REFUSED` is for good, such as for an address that does not
 * exist. `NOT_NOW` is one the server answered that it may take later. `UNREACHED` is one the server does not have, since
 * it could not be reached or was lost before the first byte of the mail was sent. `LOST` is one it may have.
 */
export type Handover =
    | { outcome: 'TAKEN' }
    | { outcome: 'REFUSED' | 'NOT_NOW' | 'UNREACHED' | 'LOST', error: unknown }

export type MailPool = {
    handOver: (mail: OutgoingMail) => Awaitable<Handover>,
    /** One with a mail in hand is closed once that is answered, and a mail still waiting for a connection fails. */
    close: () => void,
}

export type MailServer = {
    host: string | undefined,
    port: number,
    /** Whether a connection is encrypted from its first byte. It is by STARTTLS when not, and never goes without. */
    secure: boolean,
    tls: { rejectUnauthorized?: boolean, servername?: string },
}

export type ServerLimits = {
    lostAfterSilenceMs: { connect: number, greeting: number, step: number, answerToMail: number },
    msBetweenConnections: number,
    mailsPerConnection: number,
    /** How many connections a mail is tried on when the server closes each before its greeting. */
    triesToBeGreeted: number,
}

export type Lane = { connections: number, mailsPerSecond: number }
