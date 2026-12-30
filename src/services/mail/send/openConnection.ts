import '@ow-server-only'
import net from 'node:net'
import type SMTPPool from 'nodemailer/lib/smtp-pool'

type Timeouts = { connect: number, step: number, answerToMail: number }
type GetSocket = NonNullable<SMTPPool.Options['getSocket']>

/**
 * Opens the connections to the mail server for nodemailer, which has one limit of silence for all that comes after the
 * greeting. The answer to a whole mail is to be waited for longer than any other, so the limit is set here at each step,
 * by what nodemailer logs of the connection. The log is kept nowhere.
 *
 * The connections of one opener are opened `msBetween` apart, since the `rateLimit` of nodemailer does not hold back
 * the new connection it makes after each mail that is refused. Pools that are to keep that pace together share an opener.
 */
export function openConnectionWithin(timeouts: Timeouts, msBetween: number): GetSocket {
    // By the clock of `performance`, which is never set back.
    let nextOpeningAt = 0
    return (options, callback) => {
        const now = performance.now()
        const openingAt = Math.max(nextOpeningAt, now)
        nextOpeningAt = openingAt + msBetween
        setTimeout(() => open(timeouts, options, callback), openingAt - now)
    }
}

function open(timeouts: Timeouts, ...[{ host, port }, callback]: Parameters<GetSocket>) {
    const connection = net.connect({ host, port: Number(port) })
    connection.setTimeout(timeouts.connect)
    connection.on('timeout', () => {
        connection.destroy(connection.connecting ? new Error('The mail server did not answer in time') : undefined)
    })
    connection.once('error', callback)
    connection.once('connect', () => {
        connection.off('error', callback)
        connection.setKeepAlive(true)
        const info = ({ tnx }: { tnx?: string }) => {
            if (tnx === 'message') connection.setTimeout(timeouts.answerToMail)
            if (tnx === 'client' || tnx === 'server') connection.setTimeout(timeouts.step)
        }
        callback(null, { connection, transactionLog: true, logger: { info } })
    })
}
