import { mailSending } from '@/services/mail/send/constants'
import { MailHandler } from '@/services/mail/send/mailHandler'
import { openPoolsTo } from '@/services/mail/send/pools'
import nodemailer from 'nodemailer'
import { jest } from '@jest/globals'
import net from 'node:net'
import { once } from 'node:events'
import type { MailSending } from '@/services/mail/send/types'

type FakeMailServerOptions = {
    delayMs?: number,
    /** The answer to a mail that is not taken, by its address and how many times that has been tried. */
    refusal?: (address: string, times: number) => string | undefined,
    maxConnections?: number,
    /** How many mails it takes on one connection. */
    maxMessages?: number,
    /** Whether it says nothing more at a stage, which is `GREETING`, `MESSAGE` as a mail has ended, or a command. */
    isSilent?: (stage: string, address: string) => boolean,
    /** Whether it is lost at a stage. */
    isLostAt?: (stage: string, address: string) => boolean,
}

/**
 * A mail server on this machine alone, which delivers nothing. It keeps the addresses it was asked to take a
 * mail to, those of the mails it has taken and what those held, and takes each once `delayMs` have passed. A connection
 * beyond `maxConnections` is answered to try again later.
 */
export async function startFakeMailServer(
    {
        delayMs = 0,
        refusal,
        maxConnections = Infinity,
        maxMessages = Infinity,
        isSilent = () => false,
        isLostAt = () => false,
    }: FakeMailServerOptions = {}
) {
    const taken: string[] = []
    const contents: string[] = []
    const tried: string[] = []
    const sockets = new Set<net.Socket>()
    const server = net.createServer(socket => {
        socket.on('error', () => {})
        if (sockets.size >= maxConnections) {
            socket.end('421 too many connections\r\n')
            return
        }
        sockets.add(socket)
        socket.on('close', () => sockets.delete(socket))

        let received = ''
        let recipient = ''
        let inMessage = false
        let messages = 0
        const say = (line: string) => socket.writable && socket.write(`${line}\r\n`)
        const isGoneAt = (stage: string) => {
            if (isLostAt(stage, recipient)) socket.destroy()
            return socket.destroyed || isSilent(stage, recipient)
        }

        if (isGoneAt('GREETING')) return
        say('220 fake')

        /** Takes a message as it has ended, or answers a command. */
        function answer(part: string) {
            if (inMessage) {
                inMessage = false
                const address = recipient
                if (isGoneAt('MESSAGE')) return
                setTimeout(() => {
                    if (!say('250 taken')) return
                    taken.push(address)
                    contents.push(part)
                }, delayMs)
                return
            }
            const command = part.slice(0, 4).toUpperCase()
            inMessage = command === 'DATA'
            if (command === 'RCPT') {
                recipient = part.replace(/^.*<(.*)>.*$/, '$1')
                tried.push(recipient)
            }
            if (isGoneAt(command)) return
            if (command === 'MAIL' && ++messages > maxMessages) say('452 too many messages')
            else if (command === 'RCPT') {
                say(refusal?.(recipient, tried.filter(address => address === recipient).length) ?? '250 ok')
            } else say(inMessage ? '354 go on' : '250 ok')
        }

        socket.on('data', data => {
            received += data.toString()
            for (;;) {
                const end = inMessage ? '\r\n.\r\n' : '\r\n'
                const index = received.indexOf(end)
                if (index === -1) return
                const part = received.slice(0, index)
                received = received.slice(index + end.length)
                answer(part)
            }
        })
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('The fake mail server got no port')

    return {
        port: address.port,
        taken,
        contents,
        tried,
        countConnections: () => sockets.size,
        /** Takes the server away, with every connection to it. */
        stop: async () => {
            if (!server.listening) return
            const closed = once(server, 'close')
            server.close()
            sockets.forEach(socket => socket.destroy())
            await closed
        },
    }
}

/** The first wait before a round of mails tried again, and each next is one longer. nodemailer has none of these. */
export const roundWaitMs = 11

const createTransport = nodemailer.createTransport.bind(nodemailer)

/**
 * Makes the app's mail handler one that sends through the pools of production to the fake mail server, with hardly a
 * wait before it tries a mail again. Unless `isPaced`, it sends as many mails and opens as many connections a second as
 * it can. A test run's own sends nothing.
 *
 * @returns The handler, `nodemailer` as it makes its transporters, `lostAfterSilenceMs`, the limits they are made with, and
 * `close`, which lets go of their connections.
 */
export function sendThrough({ port }: { port: number }, { isPaced = false } = {}) {
    const { server, single, bulk } = mailSending
    const lostAfterSilenceMs = { ...server.lostAfterSilenceMs }
    const waitsMsWhileNoneTaken = bulk.askAgain.waitsMsWhileNoneTaken.map((_, index) => roundWaitMs + index)
    const askAgain = { ...bulk.askAgain, waitsMsWhileNoneTaken }
    const pace = isPaced ? {} : { mailsPerSecond: 0 }
    const sending: MailSending = {
        server: { ...server, lostAfterSilenceMs, ...(isPaced ? {} : { msBetweenConnections: 0 }) },
        single: { ...single, ...pace },
        bulk: { ...bulk, ...pace, askAgain },
    }

    const pools: { close: () => void }[] = []
    const transports = jest.spyOn(nodemailer, 'createTransport').mockImplementation(options => {
        const given = typeof options === 'object' ? options : {}
        const pool = createTransport({ ...given, requireTLS: false, ignoreTLS: true })
        pools.push(pool)
        return pool
    })
    return {
        handler: MailHandler.renew(sending, openPoolsTo({ host: '127.0.0.1', port, secure: false, tls: {} })),
        transports,
        lostAfterSilenceMs,
        close: () => pools.forEach(pool => pool.close()),
    }
}
