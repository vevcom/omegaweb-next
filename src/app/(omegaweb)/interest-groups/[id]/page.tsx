import { interestGroupClientCapabilities } from '@/capabilities/groups/interestGroups/clientCapabilities'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { interestGroupServerCapabilities } from '@/capabilities/groups/interestGroups/serverCapabilities'
import { omegaOrderServerCapabilities } from '@/capabilities/omegaOrder/serverCapabilities'
import { interestGroupRoutes } from '@/app/(omegaweb)/interest-groups/routes'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { groupMembersAuthorizerData } from '@/components/Group/groupMembersAuthorizerData'
import { ManageGroupMembers } from '@/components/Group/ManageGroupMembers'
import MigrateGroup from '@/components/Group/MigrateGroup'
import PensionGroup from '@/components/Group/PensionGroup'
import { groupMembersByOrder } from '@/components/Group/groupMembersByOrder'
import UserCard from '@/components/User/UserCard'
import { relationshipStatusesFor } from '@/components/User/relationshipStatusesFor'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { userLib } from '@/services/users/lib'

const { page, generateMetadata } = serverPage({
    route: interestGroupRoutes.interestGroup,
    operation: async ({ params, session }) => {
        const interestGroup = await interestGroupServerCapabilities.read({ params })
        const [members, expandedGroups, currentOrder] = await Promise.all([
            interestGroupServerCapabilities.groupType.readMembers({ params: { groupId: interestGroup.groupId } }),
            interestGroupServerCapabilities.groupType.readExpanded({}),
            omegaOrderServerCapabilities.readCurrent({}),
        ])

        const expanded = expandedGroups.find(group => group.id === interestGroup.groupId)

        const relationshipStatuses = await relationshipStatusesFor(session, members)

        return { interestGroup, members, relationshipStatuses, expanded, currentOrder }
    },
    capabilities: ({ interestGroup }) => ({
        addMembers: {
            capability: interestGroupCapabilities.members.addMembers,
            authorizerData: { groupId: interestGroup.groupId, pensioned: interestGroup.group.pensioned },
        },
    }),
    metadata: (data) => ({ title: data.interestGroup.name }),
    render: ({ data, allowed }) => {
        const { interestGroup, members, relationshipStatuses, expanded, currentOrder } = data
        const group = { groupId: interestGroup.groupId, pensioned: interestGroup.group.pensioned }
        const migration = ClientCapabilities.bind(
            ClientCapabilities.under(interestGroupClientCapabilities, 'migration'),
            { authorizerData: { migrateGroup: group } },
        )
        const memberManagement = ClientCapabilities.bind(
            ClientCapabilities.under(interestGroupClientCapabilities, 'members'),
            { authorizerData: groupMembersAuthorizerData(group) },
        )

        const activeMembersOfGroupOrder = members.filter(
            member => member.active && member.order === expanded?.order
        )

        // Memberships are kept per order, so the list is grouped by the order they belong to - the
        // current order first, then the history below it.
        const membersByOrder = members.reduce((acc, member) => {
            acc[member.order] = [...(acc[member.order] ?? []), member]
            return acc
        }, {} as Record<number, typeof members>)

        const ordersDescending = Object.keys(membersByOrder)
            .map(order => parseInt(order, 10))
            .sort((orderOne, orderTwo) => orderTwo - orderOne)

        return (
            <PageWrapper>
                {expanded && (
                    <PensionGroup
                        frame={{ as: 'div', className: 'mb-6', heading: <h2>Pensjonering</h2> }}
                        capability={ClientCapabilities.under(migration, 'pension')}
                        groupId={interestGroup.groupId}
                        groupName={interestGroup.name}
                        pensioned={interestGroup.group.pensioned}
                        currentOmegaOrder={currentOrder.order}
                    />
                )}
                {expanded && (
                    <WithGroups
                        when={allowed.addMembers.authorized}
                        fallback={<Skeleton className="mb-6 h-80 w-full" />}
                    >
                        <ManageGroupMembers
                            frame={{ as: 'div', className: 'mb-6', heading: <h2>Administrer medlemmer</h2> }}
                            capabilities={memberManagement}
                            groupId={interestGroup.groupId}
                            groupOrder={expanded.order}
                            orders={groupMembersByOrder(members, expanded.order)}
                        />
                    </WithGroups>
                )}
                {expanded && (
                    <MigrateGroup
                        frame={{ as: 'div', className: 'mb-6', heading: <h2>Migrering</h2> }}
                        capability={ClientCapabilities.under(migration, 'migrateGroup')}
                        groupId={interestGroup.groupId}
                        groupOrder={expanded.order}
                        currentOmegaOrder={currentOrder.order}
                        candidates={activeMembersOfGroupOrder.map(member => ({
                            userId: member.userId,
                            name: userLib.fullName(member.user),
                            title: member.title,
                            admin: member.admin,
                        }))}
                    />
                )}

                <h2>Medlemmer</h2>
                {ordersDescending.length === 0 && <p className="text-base-content/80 italic">Ingen medlemmer</p>}
                {ordersDescending.map(order => (
                    <div key={order}>
                        <h3 className="mt-6 text-base-content/80">{order}. Orden</h3>
                        <hr />
                        <div className="image-card-list">
                            {membersByOrder[order].map(member => (
                                <UserCard
                                    key={member.userId}
                                    user={member.user}
                                    subText={member.active ? member.title : `${member.title} (inaktiv)`}
                                    relationshipStatus={relationshipStatuses[member.userId]}
                                />
                            ))}
                        </div>
                    </div>
                ))}
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
