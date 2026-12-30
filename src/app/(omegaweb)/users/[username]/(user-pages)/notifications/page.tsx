import Card from '@/components/UI/Card'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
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

        const { channels, subscriptions } = await notificationSubscriptionServerCapabilities.readChannels({
            params: { userId: profile.user.id },
        })

        return { profile, channels, subscriptions }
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
                wholePage
            />
        </Card>
    ),
})

export default page
export { generateMetadata }
