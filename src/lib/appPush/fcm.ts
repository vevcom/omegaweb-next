import '@ow-server-only'
import { settledInBatches } from './settledInBatches'
import { pushLimits } from '@/lib/pushLimits'
import { sign } from 'jsonwebtoken'
import { z } from 'zod'
import type { AppPush, AppPushOutcome } from './types'

const serviceAccountSchema = z.object({
    project_id: z.string(),
    client_email: z.string(),
    private_key: z.string(),
    token_uri: z.string().url(),
})
type ServiceAccount = z.infer<typeof serviceAccountSchema>

const accessTokenSchema = z.object({ access_token: z.string(), expires_in: z.number() })

const refusalSchema = z.object({
    error: z.object({
        status: z.string().optional(),
        details: z.array(z.object({ errorCode: z.string().optional() })).default([]),
    }),
})

/** Pushes to Android phones through Google's push service, Firebase Cloud Messaging. */
export async function pushThroughFcm(pushes: AppPush[]): Promise<PromiseSettledResult<AppPushOutcome>[]> {
    const account = serviceAccount()
    const authorization = `Bearer ${await accessToken(account)}`
    return await settledInBatches(pushes, push => pushToPhone(push, account.project_id, authorization))
}

async function pushToPhone({ token, title, body, tag, url }: AppPush, projectId: string, authorization: string) {
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
        method: 'POST',
        headers: { authorization, 'content-type': 'application/json' },
        body: JSON.stringify({
            message: {
                token,
                notification: { title, body },
                data: url ? { url } : {},
                android: {
                    priority: 'HIGH',
                    ttl: `${pushLimits.ttlSeconds}s`,
                    notification: { tag },
                },
            },
        }),
        signal: AbortSignal.timeout(pushLimits.timeoutMs),
    })
    if (response.ok) return 'SENT'

    const refusal = refusalSchema.safeParse(await response.json().catch(() => null)).data?.error
    const code = refusal?.details.find(({ errorCode }) => errorCode)?.errorCode ?? refusal?.status
    // Not by the 404 alone, which a wrong project would give for every phone.
    if (code === 'UNREGISTERED') return 'GONE'
    throw new Error(`FCM answered ${response.status} ${code ?? ''}`)
}

const accessTokens = new Map<string, { token: string, renewAt: number }>()

/** Google's own token for the service account, which it hands out for an assertion the account signs. */
async function accessToken(account: ServiceAccount): Promise<string> {
    const granted = accessTokens.get(account.client_email)
    if (granted && Date.now() < granted.renewAt) return granted.token

    const assertion = sign({ scope: 'https://www.googleapis.com/auth/firebase.messaging' }, account.private_key, {
        algorithm: 'RS256',
        issuer: account.client_email,
        audience: account.token_uri,
        expiresIn: 60 * 60,
    })
    const response = await fetch(account.token_uri, {
        method: 'POST',
        body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
        signal: AbortSignal.timeout(pushLimits.timeoutMs),
    })
    if (!response.ok) throw new Error(`Google gave the service account no token: ${response.status}`)

    const answer = accessTokenSchema.parse(await response.json())
    accessTokens.set(account.client_email, {
        token: answer.access_token,
        renewAt: Date.now() + (answer.expires_in - 5 * 60) * 1000,
    })
    return answer.access_token
}

function serviceAccount(): ServiceAccount {
    const json = Buffer.from(process.env.FCM_SERVICE_ACCOUNT ?? '', 'base64').toString('utf-8')
    try {
        return serviceAccountSchema.parse(JSON.parse(json))
    } catch {
        // Without the cause, which can quote the key.
        throw new Error('FCM_SERVICE_ACCOUNT is not the base64 encoding of a service account\'s JSON')
    }
}
