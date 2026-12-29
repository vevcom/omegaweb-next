import AddNotificationChannel from './AddNotificationChannel'
import ChannelAccess from './ChannelAccess'
import { CreateNotificationChannelSubmitter } from './ManualNotificationChannelSubmitters'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import {
    manualNotificationChannelServerCapabilities,
} from '@/capabilities/notifications/channels/manual/serverCapabilities'
import {
    specialNotificationChannelServerCapabilities,
} from '@/capabilities/notifications/channels/special/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import RowLink from '@/components/Table/RowLink'
import { appHref } from '@/lib/sites/href'
import Table from '@/components/Table/Table'
import type { ChannelWithAccess } from '@/services/notifications/channels/types'
import type { PageOperationArgs } from '@/app/ServerPage'

type ChannelRow = {
    channel: ChannelWithAccess,
    depth: number,
}

/**
 * Flattens the channel tree (rooted at the special ROOT channel) into a depth-first,
 * alphabetically-sorted list so it can be rendered as an indented table.
 */
function orderByHierarchy(channels: ChannelWithAccess[]): ChannelRow[] {
    const root = channels.find(channel => channel.special === 'ROOT')
    const rows: ChannelRow[] = []
    const visited = new Set<number>()

    function visit(channel: ChannelWithAccess, depth: number) {
        visited.add(channel.id)
        rows.push({ channel, depth })

        channels
            .filter(candidate => candidate.parentId === channel.id && !visited.has(candidate.id))
            .sort((a, b) => a.name.localeCompare(b.name))
            .forEach(child => visit(child, depth + 1))
    }

    if (root) visit(root, 0)

    // Anything not reachable from ROOT shouldn't normally happen, but is still shown so nothing is hidden.
    channels
        .filter(channel => !visited.has(channel.id))
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach(channel => rows.push({ channel, depth: 0 }))

    return rows
}

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('notification-channels', session)
        const [special, manual] = await Promise.all([
            specialNotificationChannelServerCapabilities.readMany({}),
            manualNotificationChannelServerCapabilities.readMany({}),
        ])
        return [...special, ...manual]
    },
    metadata: () => ({ title: 'Varslingskanaler' }),
    render: ({ data: channels }) => {
        const rows = orderByHierarchy(channels)

        return (
            <PageWrapper
                headerItem={
                    <Form.Allowed submitter={CreateNotificationChannelSubmitter}>
                        <AddHeaderItemPopUp popUpKey="CreateNotificationChannel">
                            <div className="min-w-[50vw]">
                                <WithGroups fallback={<Skeleton className="h-[40rem] w-full" />}>
                                    <AddNotificationChannel channels={channels}/>
                                </WithGroups>
                            </div>
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                }
            >
                <Table>
                    <thead>
                        <tr>
                            <th>Navn</th>
                            <th>Beskrivelse</th>
                            <th>Hvem har tilgang</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(({ channel, depth }) => (
                            <tr key={channel.id} className="relative">
                                <td>
                                    <span
                                        className="inline-flex items-center"
                                        style={{ paddingLeft: `${depth * 1.5}rem` }}
                                    >
                                        {depth > 0 ? <span
                                            className="
                                                inline-block size-[0.6em] mr-[0.6em] border-l-2 border-b-2
                                                border-base-content/80
                                            "
                                            aria-hidden="true"
                                        /> : null}
                                        <RowLink href={appHref(`/admin/notification-channels/${channel.id}`)}>
                                            {channel.name}
                                        </RowLink>
                                    </span>
                                    {channel.purpose === 'SPECIAL'
                                        ? <span
                                            className="
                                                ml-[0.6em] py-[0.1em] px-[0.6em] rounded-full
                                                bg-[color-mix(in_srgb,var(--color-primary),transparent_80%)] text-primary
                                                text-s font-medium uppercase tracking-[0.03em] whitespace-nowrap
                                            "
                                        >
                                            {channel.special ?? channel.eventKind}
                                        </span>
                                        : null}
                                </td>
                                <td className="text-base-content/80">{channel.description || '—'}</td>
                                <td className="text-base-content/80">
                                    <WithGroups
                                        when={typeof channel.access === 'object' && 'visibility' in channel.access}
                                        fallback={<Skeleton className="h-6 w-40" />}
                                    >
                                        <ChannelAccess access={channel.access} />
                                    </WithGroups>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </Table>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
