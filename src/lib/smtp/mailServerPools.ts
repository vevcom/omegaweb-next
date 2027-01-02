import '@ow-server-only'
import { mailPoolOf } from './mailPool'
import { openConnectionWithin } from './openConnection'
import { serverOptionsOf } from './serverOptions'
import type { Lane, MailPool, MailServer, ServerLimits } from './types'

export function mailServerPools(
    server: MailServer,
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
            ...serverOptionsOf(server),
            getSocket: openAtSharedPace,
            connectionTimeout: lostAfterSilenceMs.connect,
            greetingTimeout: lostAfterSilenceMs.greeting,
            // nodemailer's one limit for the rest, so the longest. The shorter one is kept by `openConnectionWithin`.
            socketTimeout: lostAfterSilenceMs.answerToMail,
        }, null),
    }
}
