import '@ow-server-only'
import type { MailServer } from './types'

/** How nodemailer is told to reach a mail server. */
export function serverOptionsOf({ host, port, secure, tls }: MailServer) {
    return {
        host,
        port,
        secure,
        // Only STARTTLS on non-implicit-TLS ports - secure:true (465) already encrypts from connect.
        ...(secure ? {} : { requireTLS: true }),
        ...(Object.keys(tls).length > 0 ? { tls } : {}),
    }
}
