import { jest } from '@jest/globals'
import net from 'node:net'
import { once } from 'node:events'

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

/** The wait before each round of mails tried again. nodemailer has no wait of just this length. */
export const roundWaitMs = 11

/**
 * Makes the app's mail handler the one it is in production, with two connections to the fake mail server for
 * each of its transporters and hardly a wait before it tries a mail again. Unless `isPaced`, it sends as many mails and
 * opens as many connections a second as it can. A test run's own sends nothing.
 *
 * @returns The handler, `nodemailer` as it makes its transporters, and `close`, which lets go of its connections.
 */
export async function sendThrough({ port }: { port: number }, { isPaced = false } = {}) {
    jest.resetModules()
    const environment = jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: 'production' })
    const { default: nodemailer } = await import('nodemailer')
    const { mailHandlerSingleton } = await import('@/services/mail/send/mailHandler')
    const { bulkMailRetry, mailTimeouts, transportOptions } = await import('@/services/mail/send/constants')
    const { openConnectionWithin } = await import('@/services/mail/send/openConnection')
    environment.restore()
    jest.replaceProperty(bulkMailRetry, 'waitsMs', bulkMailRetry.waitsMs.map(() => roundWaitMs))

    const createTransport = nodemailer.createTransport.bind(nodemailer)
    const pools: { close: () => void }[] = []
    const transports = jest.spyOn(nodemailer, 'createTransport').mockImplementation(() => {
        const pool = createTransport({
            ...transportOptions(2),
            ...(isPaced ? {} : { rateLimit: undefined, getSocket: openConnectionWithin(mailTimeouts, 0) }),
            host: '127.0.0.1',
            port,
            secure: false,
            requireTLS: false,
            ignoreTLS: true,
        })
        pools.push(pool)
        return pool
    })
    const handler = mailHandlerSingleton()
    global.mailHandler = handler
    return { handler, transports, close: () => pools.forEach(pool => pool.close()) }
}
