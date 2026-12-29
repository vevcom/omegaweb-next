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
import { browserPushSubscriptionCapabilities } from '@/capabilities/notifications/browserPushSubscription/capabilities'
import { pushIsConfigured, vapid } from '@/services/notifications/methods/constants'
import PushDeviceSettings from '@/components/PushNotifications/PushDeviceSettings'
import NotificationSubscriptionTree from '@/components/Notifications/NotificationSubscriptionTree'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: userRoutes.user.notifications,
    operation: async ({ params, session }) => {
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
    }),
    render: ({ data, allowed }) => (
        <Card>
            <h2>Varslinger</h2>
            {allowed.managePushDevice.authorized && (
                <PushDeviceSettings
                    userId={data.profile.user.id}
                    vapidPublicKey={pushIsConfigured ? vapid.publicKey : null}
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
