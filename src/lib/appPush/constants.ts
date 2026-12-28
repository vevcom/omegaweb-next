import { AppPlatform } from '@/prisma-generated-pn-types'

export const appPushLimits = {
    /** How long Apple or Google holds on to a push for a phone that is off. */
    ttlSeconds: 24 * 60 * 60,
    /** How long either may take to answer before the push counts as failed. */
    timeoutMs: 10 * 1000,
    maxConcurrent: 50,
} as const

/** The platforms this server holds the keys to push to, see .env.default. */
export function appPushPlatforms(): AppPlatform[] {
    return [
        ...(process.env.APNS_KEY && process.env.APNS_KEY_ID ? [AppPlatform.IOS] : []),
        ...(process.env.FCM_SERVICE_ACCOUNT ? [AppPlatform.ANDROID] : []),
    ]
}
