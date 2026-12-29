import NotificationForm from './NotificationForm'
import { texts } from './texts'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import {
    manualNotificationChannelServerCapabilities,
} from '@/capabilities/notifications/channels/manual/serverCapabilities'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('send-notification', session)
        return manualNotificationChannelServerCapabilities.readMany({})
    },
    capabilities: () => ({
        createNotification: { capability: manualNotificationChannelCapabilities.createNotification },
    }),
    metadata: () => ({ title: texts.sendNotification }),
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
