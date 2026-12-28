import '@ow-server-only'
import { appPushLimits } from './constants'
import { settledInBatches } from './settledInBatches'
import { readPemEnvBase64 } from '@/lib/jwt/readPemEnvBase64'
import { ServiceError } from '@/services/error'
import { sign } from 'jsonwebtoken'
import { once } from 'node:events'
import { connect } from 'node:http2'
import { text } from 'node:stream/consumers'
import type { AppPush, AppPushOutcome } from './types'
import type { ClientHttp2Session, ClientHttp2Stream } from 'node:http2'

/** Pushes to iPhones and iPads through Apple's push service, APNs, over one connection. */
export async function pushThroughApns(pushes: AppPush[]): Promise<PromiseSettledResult<AppPushOutcome>[]> {
    const session = connect(process.env.APNS_ORIGIN || 'https://api.push.apple.com')
    // Every push fails with the connection, so its error is told by them. Unheard it would end the worker.
    session.on('error', () => {})
    try {
        // How many pushes may be under way is among the settings.
        await once(session, 'remoteSettings', { signal: AbortSignal.timeout(appPushLimits.timeoutMs) })
        return await settledInBatches(pushes, push => pushToPhone(session, push))
    } finally {
        session.destroy()
    }
}

async function pushToPhone(session: ClientHttp2Session, { token, app, title, body, tag, url }: AppPush) {
    const request = session.request({
        ':method': 'POST',
        ':path': `/3/device/${token.toLowerCase()}`,
        authorization: `bearer ${providerToken(app.appleTeamId)}`,
        'apns-topic': app.id,
        'apns-push-type': 'alert',
        'apns-priority': '10',
        'apns-expiration': String(nowInSeconds() + appPushLimits.ttlSeconds),
        'apns-collapse-id': tag,
    }, { signal: AbortSignal.timeout(appPushLimits.timeoutMs) })
    request.end(JSON.stringify({
        aps: { alert: { title, body }, sound: 'default' },
        ...(url ? { url } : {}),
    }))

    const status = await statusOf(request)
    const answer = await text(request)
    if (status === 200) return 'SENT'
    // Any other refusal can be our own mistake, such as a token from Apple's sandbox, and must not cost a phone its place.
    if (status === 410) return 'GONE'
    throw new Error(`APNs answered ${status} ${answer.slice(0, 200)}`)
}

function statusOf(request: ClientHttp2Stream): Promise<number | undefined> {
    return new Promise((resolve, reject) => {
        request.on('response', headers => resolve(headers[':status']))
        request.on('error', reject)
        request.on('close', () => reject(new Error('APNs closed the request without an answer')))
    })
}

const providerTokens = new Map<string, { token: string, signedAt: number }>()

/** Apple refuses a token over an hour old, and one who makes a new more often than every 20 minutes. */
function providerToken(teamId: string | undefined): string {
    if (!teamId) throw new ServiceError('INVALID CONFIGURATION', 'The app has no appleTeamId in sites.json')
    const signed = providerTokens.get(teamId)
    if (signed && nowInSeconds() - signed.signedAt < 40 * 60) return signed.token

    const token = sign({}, readPemEnvBase64(process.env.APNS_KEY ?? ''), {
        algorithm: 'ES256',
        keyid: process.env.APNS_KEY_ID,
        issuer: teamId,
    })
    providerTokens.set(teamId, { token, signedAt: nowInSeconds() })
    return token
}

function nowInSeconds() {
    return Math.floor(Date.now() / 1000)
}
