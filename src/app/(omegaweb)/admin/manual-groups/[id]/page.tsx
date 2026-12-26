import { manualGroupClientCapabilities } from '@/capabilities/groups/manualGroups/clientCapabilities'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { manualGroupServerCapabilities } from '@/capabilities/groups/manualGroups/serverCapabilities'
import { omegaOrderServerCapabilities } from '@/capabilities/omegaOrder/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { groupMembersAuthorizerData } from '@/components/Group/groupMembersAuthorizerData'
import { ManageGroupMembers } from '@/components/Group/ManageGroupMembers'
import MigrateGroup from '@/components/Group/MigrateGroup'
import PensionGroup from '@/components/Group/PensionGroup'
import { groupMembersByOrder } from '@/components/Group/groupMembersByOrder'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { notFound } from 'next/navigation'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ id: string }>) => {
        const id = Number(params.id)
        if (!Number.isInteger(id)) notFound()

        const manualGroup = await manualGroupServerCapabilities.read({ params: { id } })

        // The page reads the group's members, so it is guarded by `readMembers` rather than `read`:
        // `MANUAL_GROUP_USE` is a default permission, held by a visitor with no session at all.
        const members = await manualGroupServerCapabilities.groupType.readMembers({
            params: { groupId: manualGroup.groupId },
        })

        const [expandedGroups, currentOrder] = await Promise.all([
            manualGroupServerCapabilities.groupType.readExpanded({}),
            omegaOrderServerCapabilities.readCurrent({}),
        ])

        const expanded = expandedGroups.find(group => group.id === manualGroup.groupId)
        if (!expanded) notFound()

        return { manualGroup, expanded, members, currentOrder }
    },
    capabilities: ({ manualGroup }) => ({
        addMembers: {
            capability: manualGroupCapabilities.members.addMembers,
            authorizerData: { groupId: manualGroup.groupId, pensioned: manualGroup.group.pensioned },
        },
    }),
    metadata: (data) => ({ title: data.manualGroup.name }),
    render: ({ data, allowed }) => {
        const { manualGroup, expanded, members, currentOrder } = data
        const group = { groupId: manualGroup.groupId, pensioned: manualGroup.group.pensioned }
        const migration = ClientCapabilities.bind(ClientCapabilities.under(manualGroupClientCapabilities, 'migration'), {
            authorizerData: { migrateGroup: group },
        })
        const memberManagement = ClientCapabilities.bind(
            ClientCapabilities.under(manualGroupClientCapabilities, 'members'),
            { authorizerData: groupMembersAuthorizerData(group) },
        )

        // Only the active members of the group's own order can be carried into the next one.
        const membersOfGroupOrder = members.filter(
            member => member.active && member.order === expanded.order
        )

        return (
            <PageWrapper>
                <div className="flex flex-col gap-6">
                    <div className="flex gap-6 text-base-content/80">
                        <span>Kortnavn: {manualGroup.shortName}</span>
                        <span>Orden: {expanded.order}</span>
                        <span>Aktive medlemmer: {expanded.members}</span>
                    </div>

                    <PensionGroup
                        frame={{ as: 'div', className: '[&_h2]:mb-2', heading: <h2>Pensjonering</h2> }}
                        capability={ClientCapabilities.under(migration, 'pension')}
                        groupId={manualGroup.groupId}
                        groupName={manualGroup.name}
                        pensioned={manualGroup.group.pensioned}
                        currentOmegaOrder={currentOrder.order}
                    />

                    <WithGroups when={allowed.addMembers.authorized} fallback={<Skeleton className="h-80 w-full" />}>
                        <ManageGroupMembers
                            frame={{ as: 'div', className: '[&_h2]:mb-2', heading: <h2>Medlemmer</h2> }}
                            capabilities={memberManagement}
                            groupId={manualGroup.groupId}
                            groupOrder={expanded.order}
                            orders={groupMembersByOrder(members, expanded.order)}
                        />
                    </WithGroups>

                    <MigrateGroup
                        frame={{ as: 'div', className: '[&_h2]:mb-2', heading: <h2>Migrering</h2> }}
                        capability={ClientCapabilities.under(migration, 'migrateGroup')}
                        groupId={manualGroup.groupId}
                        groupOrder={expanded.order}
                        currentOmegaOrder={currentOrder.order}
                        candidates={membersOfGroupOrder.map(member => ({
                            userId: member.userId,
                            name: `${member.user.firstname} ${member.user.lastname}`,
                            title: member.title,
                            admin: member.admin,
                        }))}
                    />
                </div>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
