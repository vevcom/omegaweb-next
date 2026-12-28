import { AppPlatform } from '@/prisma-generated-pn-types'

/** The platforms this server holds the keys to push to, see .env.default. */
export function appPushPlatforms(): AppPlatform[] {
    return [
        ...(process.env.APNS_KEY && process.env.APNS_KEY_ID ? [AppPlatform.IOS] : []),
        ...(process.env.FCM_SERVICE_ACCOUNT ? [AppPlatform.ANDROID] : []),
    ]
}
