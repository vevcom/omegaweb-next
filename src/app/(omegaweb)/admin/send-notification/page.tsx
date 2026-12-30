import NotificationForm from './NotificationForm'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import {
    manualNotificationChannelServerCapabilities,
} from '@/capabilities/notifications/channels/manual/serverCapabilities'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.sendNotification,
    operation: async ({ session }) => {
        await authorizeAdminPage('send-notification', session)
        return manualNotificationChannelServerCapabilities.readMany({})
    },
    capabilities: () => ({
        createNotification: { capability: manualNotificationChannelCapabilities.createNotification },
    }),
    metadata: () => ({ title: 'Send varsel' }),
    render: ({ data: channels, allowed }) => (
        <PageWrapper>
            {allowed.createNotification.authorized && (
                <WithGroups fallback={<Skeleton className="h-[40rem] w-full" />}>
                    <NotificationForm channels={channels}/>
                </WithGroups>
            )}
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
