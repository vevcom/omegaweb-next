import Card from '@/components/UI/Card'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { manualNotificationChannelOperations } from '@/services/notifications/channels/manual/operations'
import { specialNotificationChannelOperations } from '@/services/notifications/channels/special/operations'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'
import { browserPushSubscriptionCapabilities } from '@/capabilities/notifications/browserPushSubscription/capabilities'
import { pushIsConfigured, vapid } from '@/services/notifications/methods/constants'
import PushDeviceSettings from '@/components/PushNotifications/PushDeviceSettings'
import NotificationSubscriptionTree from '@/components/Notifications/NotificationSubscriptionTree'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'notifications', session)

        const [special, manual, subscriptions] = await Promise.all([
            specialNotificationChannelOperations.readMany({}),
            manualNotificationChannelOperations.readMany({}),
            notificationSubscriptionOperations.read({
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
