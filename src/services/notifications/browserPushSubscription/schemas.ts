import { pushServiceDomains } from './constants'
import { texts } from '@/services/notifications/texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { z } from 'zod'

export const browserPushSubscriptionDataFieldSchemas = z.object({
    pushServiceUrl: z.string().max(2048).refine(isPushServiceUrl, issueMessage(texts.unknownPushService)),
    publicKey: z.string().min(1).max(256),
    authSecret: z.string().min(1).max(256),
})

export const browserPushSubscriptionParamsFieldSchemas = z.object({
    userId: z.number(),
    pushServiceUrl: z.string(),
})

function isPushServiceUrl(url: string) {
    if (!URL.canParse(url)) return false
    const { protocol, hostname } = new URL(url)
    return protocol === 'https:' && pushServiceDomains.some(domain =>
        hostname === domain || hostname.endsWith(`.${domain}`)
    )
}
