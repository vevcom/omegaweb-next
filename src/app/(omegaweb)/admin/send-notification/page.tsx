import NotificationForm from './NotificationForm'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { manualNotificationChannelOperations } from '@/services/notifications/channels/manual/operations'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('send-notification', session)
        return manualNotificationChannelOperations.readMany({})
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
