import '@ow-server-only'
import { serverOptionsOf } from './serverOptions'
import nodemailer from 'nodemailer'
import type { MailServer } from './types'

/**
 * Connects to the mail server and hands it no mail. Rejects when it does not greet, or is silent for `limitMs`. The
 * connection is outside the pace the pools keep, so that neither waits for the other.
 */
export async function greetMailServer(server: MailServer, limitMs: number) {
    const transporter = nodemailer.createTransport({
        ...serverOptionsOf(server),
        dnsTimeout: limitMs,
        connectionTimeout: limitMs,
        greetingTimeout: limitMs,
        socketTimeout: limitMs,
    })
    await transporter.verify()
}
