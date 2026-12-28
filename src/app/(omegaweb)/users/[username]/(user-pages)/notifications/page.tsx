import Card from '@/components/UI/Card'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import {
    manualNotificationChannelServerCapabilities,
} from '@/capabilities/notifications/channels/manual/serverCapabilities'
import {
    specialNotificationChannelServerCapabilities,
} from '@/capabilities/notifications/channels/special/serverCapabilities'
import {
    notificationSubscriptionServerCapabilities,
} from '@/capabilities/notifications/subscription/serverCapabilities'
import { appPushDeviceCapabilities } from '@/capabilities/notifications/appPushDevice/capabilities'
import { browserPushSubscriptionCapabilities } from '@/capabilities/notifications/browserPushSubscription/capabilities'
import { appPushPlatforms } from '@/lib/appPush/constants'
import { pushIsConfigured, vapid } from '@/services/notifications/methods/constants'
import PushDeviceSettings from '@/components/PushNotifications/PushDeviceSettings'
import NotificationSubscriptionTree from '@/components/Notifications/NotificationSubscriptionTree'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'notifications', session)

        const [special, manual, subscriptions] = await Promise.all([
            specialNotificationChannelServerCapabilities.readMany({}),
            manualNotificationChannelServerCapabilities.readMany({}),
            notificationSubscriptionServerCapabilities.read({
                params: {
                    userId: profile.user.id
                },
            }),
        ])

        return { profile, channels: [...special, ...manual], subscriptions }
    },
    capabilities: (data) => ({
        managePushDevice: {
            capability: browserPushSubscriptionCapabilities.create,
            authorizerData: { userId: data.profile.user.id },
        },
        manageAppPushDevice: {
            capability: appPushDeviceCapabilities.create,
            authorizerData: { userId: data.profile.user.id },
        },
    }),
    render: ({ data, allowed }) => (
        <Card>
            <h2>Varslinger</h2>
            {allowed.managePushDevice.authorized && (
                <PushDeviceSettings
                    userId={data.profile.user.id}
                    vapidPublicKey={pushIsConfigured ? vapid.publicKey : null}
                    appPlatforms={allowed.manageAppPushDevice.authorized ? appPushPlatforms() : []}
                />
            )}
            <NotificationSubscriptionTree
                userId={data.profile.user.id}
                channels={data.channels}
                subscriptions={data.subscriptions}
            />
        </Card>
    ),
})

export default page
export { generateMetadata }
