import NotificationForm from './NotificationForm'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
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
            {allowed.createNotification.authorized && <NotificationForm channels={channels}/>}
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
