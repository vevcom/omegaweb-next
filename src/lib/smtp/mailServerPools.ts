import '@ow-server-only'
import { mailPoolOf } from './mailPool'
import { openConnectionWithin } from './openConnection'
import type { Lane, MailPool, MailServer, ServerLimits } from './types'

export function mailServerPools(
    { host, port, secure, tls }: MailServer,
    { lostAfterSilenceMs, msBetweenConnections, mailsPerConnection, triesToBeGreeted }: ServerLimits,
) {
    const openAtSharedPace = openConnectionWithin(lostAfterSilenceMs, msBetweenConnections)

    return {
        open: ({ connections, mailsPerSecond }: Lane): MailPool => mailPoolOf({
            pool: true,
            maxConnections: connections,
            maxMessages: mailsPerConnection,
            maxRequeues: triesToBeGreeted - 1,
            rateDelta: 1000,
            rateLimit: mailsPerSecond,
            host,
            port,
            secure,
            getSocket: openAtSharedPace,
            connectionTimeout: lostAfterSilenceMs.connect,
            greetingTimeout: lostAfterSilenceMs.greeting,
            // nodemailer's one limit for the rest, so the longest. The shorter one is kept by `openConnectionWithin`.
            socketTimeout: lostAfterSilenceMs.answerToMail,
            // Only STARTTLS on non-implicit-TLS ports - secure:true (465) already encrypts from connect.
            ...(secure ? {} : { requireTLS: true }),
            ...(Object.keys(tls).length > 0 ? { tls } : {}),
        }, null),
    }
}
