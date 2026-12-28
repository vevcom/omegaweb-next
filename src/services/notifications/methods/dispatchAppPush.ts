import { pushText } from './helpers'
import { pushThroughApns } from '@/lib/appPush/apns'
import { pushThroughFcm } from '@/lib/appPush/fcm'
import { DomainContext } from '@/lib/sites/context'
import { siteNameSchema, Site } from '@/lib/sites/site'
import logger from '@/lib/logger'
import { ServiceError } from '@/services/error'
import { AppPlatform } from '@/prisma-generated-pn-types'
import type { AppPushRecipient, NotificationWithChannel } from './types'
import type { AppPush, AppPushOutcome } from '@/lib/appPush/types'

/**
 * Pushes a notification to the site's app on each of the given phones. As with the browsers, a
 * failure is logged and the push is not retried.
 *
 * @returns How many pushes were accepted, and the ids of the phones the app is gone from.
 */
export async function sendAppPushes(notification: NotificationWithChannel, recipients: AppPushRecipient[]) {
    const pushes = recipients.flatMap(recipient => {
        const site = siteNameSchema.safeParse(recipient.site)
        const app = site.success ? DomainContext.appOfSite(Site.of(site.data)) : null
        // A site can stop shipping as an app while phones still have it.
        return app ? [{
            deviceId: recipient.id,
            platform: recipient.platform,
            push: {
                token: recipient.token,
                app,
                ...pushText(notification, recipient.user),
                tag: `notification-${notification.id}`,
                url: notification.url,
            },
        }] : []
    })

    const [apple, google] = await Promise.all([
        pushToPlatform(AppPlatform.IOS, pushThroughApns),
        pushToPlatform(AppPlatform.ANDROID, pushThroughFcm),
    ])
    return {
        pushed: apple.pushed + google.pushed,
        goneDeviceIds: [...apple.goneDeviceIds, ...google.goneDeviceIds],
    }

    /** A service that is down or refuses our key costs its own pushes, and not the other's. */
    async function pushToPlatform(
        platform: AppPlatform,
        pushThrough: (pushes: AppPush[]) => Promise<PromiseSettledResult<AppPushOutcome>[]>,
    ) {
        const onPlatform = pushes.filter(push => push.platform === platform)
        if (onPlatform.length === 0) return { pushed: 0, goneDeviceIds: [] }

        const results = await pushThrough(onPlatform.map(({ push }) => push))
            .catch((reason: unknown) => onPlatform.map(() => ({ status: 'rejected' as const, reason })))
        const reasons = results.flatMap(result => (result.status === 'rejected' ? [textOf(result.reason)] : []))
        if (reasons.length > 0) {
            const distinct = Array.from(new Set(reasons)).join(', ')
            logger.warn(`Pushing notification ${notification.id} failed for ${reasons.length} ${platform} apps: ${distinct}`)
        }
        return {
            pushed: results.filter(result => result.status === 'fulfilled' && result.value === 'SENT').length,
            goneDeviceIds: onPlatform.flatMap(({ deviceId }, index) => {
                const result = results[index]
                return result.status === 'fulfilled' && result.value === 'GONE' ? [deviceId] : []
            }),
        }
    }
}

/** A service error keeps its text among its errors, and a failed fetch keeps why in its cause. */
function textOf(reason: unknown) {
    if (reason instanceof ServiceError) return reason.errors.map(({ message }) => message).join(', ')
    return reason instanceof Error && reason.cause instanceof Error ? `${reason}: ${reason.cause}` : String(reason)
}
