import ChannelSettings from './ChannelSettings'
import ChannelVisibilityForm from './ChannelVisibilityForm'
import SpecialChannelInfo from './SpecialChannelInfo'
import {
    manualNotificationChannelServerCapabilities,
} from '@/capabilities/notifications/channels/manual/serverCapabilities'
import {
    specialNotificationChannelServerCapabilities,
} from '@/capabilities/notifications/channels/special/serverCapabilities'
import { mailAliasServerCapabilities } from '@/capabilities/mail/alias/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { notFound } from 'next/navigation'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.notificationChannels.channel,
    operation: async ({ params, session }) => {
        await authorizeAdminPage('notification-channels', session)

        const [special, manual, mailAliases] = await Promise.all([
            specialNotificationChannelServerCapabilities.readMany({}),
            manualNotificationChannelServerCapabilities.readMany({}),
            mailAliasServerCapabilities.readMany({ params: {} }),
        ])
        const channels = [...special, ...manual]

        const selected = channels.find(channel => channel.id === params.currentId)

        if (!selected) {
            notFound()
        }

        return { channels, mailAliases, selected }
    },
    metadata: (data) => ({ title: data.selected.name }),
    render: ({ data }) => (data.selected.purpose === 'SPECIAL' ? (
        <SpecialChannelInfo channel={data.selected} />
    ) : (
        <ChannelSettings
            channels={data.channels}
            currentChannel={data.selected}
            mailAliases={data.mailAliases}
            visibilityForm={
                <WithGroups fallback={<Skeleton className="h-60 w-full" />}>
                    <ChannelVisibilityForm channel={data.selected} />
                </WithGroups>
            }
        />
    )),
})

export default page
export { generateMetadata }
