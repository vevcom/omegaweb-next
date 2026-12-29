import { jest } from '@jest/globals'
import { z } from 'zod'
import { generateKeyPairSync } from 'node:crypto'
import { createServer } from 'node:http2'
import type { KeyObject } from 'node:crypto'
import type { IncomingHttpHeaders, ServerHttp2Stream } from 'node:http2'
import type { AddressInfo } from 'node:net'

const sentSchema = z.object({ message: z.object({ token: z.string() }).passthrough() })

const endings: (() => unknown)[] = []

type Answer = { status: number, body?: unknown }

const apple = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const google = generateKeyPairSync('rsa', { modulusLength: 2048 })
export const applePublicKey = pemOf(apple.publicKey)
export const googlePublicKey = pemOf(google.publicKey)

/** Apple's service on this machine, and the keys to push through it in the environment. Null is no answer at all. */
export async function fakeApns(answerTo: (token: string) => Answer | null) {
    const pushes: { headers: IncomingHttpHeaders, body: unknown }[] = []
    let connections = 0
    const server = createServer()
    server.on('session', () => {
        connections += 1
    })
    server.on('stream', (stream: ServerHttp2Stream, headers: IncomingHttpHeaders) => {
        let body = ''
        stream.on('error', () => {})
        stream.on('data', chunk => {
            body += String(chunk)
        })
        stream.on('end', () => {
            pushes.push({ headers, body: JSON.parse(body) })
            const answer = answerTo(String(headers[':path']).replace('/3/device/', ''))
            if (!answer) return
            stream.respond({ ':status': answer.status })
            stream.end(answer.body ? JSON.stringify(answer.body) : '')
        })
    })
    await new Promise<void>(resolve => {
        server.listen(0, '127.0.0.1', resolve)
    })
    process.env.APNS_ORIGIN = `http://127.0.0.1:${portOf(server.address())}`
    process.env.APNS_KEY = base64(apple.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString())
    process.env.APNS_KEY_ID = 'KEY1234567'
    const close = () => new Promise(resolve => {
        server.close(resolve)
    })
    endings.push(close)
    return { pushes, connections: () => connections, close }
}

/** Google's service in place of `fetch`, which lets nothing out, and the service account in the environment. */
export function fakeFcm(answerTo: (token: string) => Answer) {
    const pushes: { url: string, authorization: string | null, message: Record<string, unknown> }[] = []
    const assertions: string[] = []
    process.env.FCM_SERVICE_ACCOUNT = base64(JSON.stringify({
        project_id: 'omega-test',
        client_email: 'push@omega-test.example',
        private_key: google.privateKey.export({ type: 'pkcs8', format: 'pem' }),
        token_uri: 'https://google.example/token',
    }))
    const fetched = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const request = new Request(input, init)
        if (request.url === 'https://google.example/token') {
            assertions.push(new URLSearchParams(await request.text()).get('assertion') ?? '')
            return Response.json({ access_token: 'granted', expires_in: 3600 })
        }
        const { message } = sentSchema.parse(await request.json())
        pushes.push({ url: request.url, authorization: request.headers.get('authorization'), message })
        const { status, body = {} } = answerTo(message.token)
        return Response.json(body, { status })
    })
    endings.push(() => fetched.mockRestore())
    return { pushes, assertions }
}

/** Ends the services and takes their keys out of the environment, so the next test starts from a server without them. */
export async function endFakePushServices() {
    await Promise.all(endings.splice(0).map(end => end()))
    const names = ['APNS_ORIGIN', 'APNS_KEY', 'APNS_KEY_ID', 'FCM_SERVICE_ACCOUNT']
    for (const name of names) Reflect.deleteProperty(process.env, name)
}

export const unregistered: Answer = {
    status: 404,
    body: { error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } },
}

function pemOf(key: KeyObject) {
    return key.export({ type: 'spki', format: 'pem' }).toString()
}

function base64(value: string) {
    return Buffer.from(value).toString('base64')
}

function portOf(address: AddressInfo | string | null) {
    if (!address || typeof address === 'string') throw new Error('The server listens on no port')
    return address.port
}
