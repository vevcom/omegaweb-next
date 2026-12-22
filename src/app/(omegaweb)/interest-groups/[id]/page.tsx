import { interestGroupClientCapabilities } from '@/capabilities/groups/interestGroups/clientCapabilities'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import { MigrateGroupSubmitter, PensionGroupSubmitter } from '@/components/Group/GroupMigrationSubmitters'
import {
    AddGroupMembersSubmitter,
    RemoveGroupMembersSubmitter,
} from '@/components/Group/GroupMemberManagementSubmitters'
import { ManageGroupMembers } from '@/components/Group/ManageGroupMembers'
import MigrateGroup from '@/components/Group/MigrateGroup'
import PensionGroup from '@/components/Group/PensionGroup'
import { groupMembersByOrder } from '@/components/Group/groupMembersByOrder'
import UserCard from '@/components/User/UserCard'
import { notFound } from 'next/navigation'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ id: string }>) => {
        const id = Number(params.id)
        if (!Number.isInteger(id)) notFound()

        const interestGroup = await interestGroupOperations.read({ params: { id } })
        const [members, expandedGroups, currentOrder] = await Promise.all([
            interestGroupOperations.readMembers({ params: { groupId: interestGroup.groupId } }),
            interestGroupOperations.readExpanded({}),
            omegaOrderOperations.readCurrent({}),
        ])

        const expanded = expandedGroups.find(group => group.id === interestGroup.groupId)

        return { interestGroup, members, expanded, currentOrder }
    },
    metadata: (data) => ({ title: data.interestGroup.name }),
    render: ({ data }) => {
        const { interestGroup, members, expanded, currentOrder } = data
        const group = { groupId: interestGroup.groupId, pensioned: interestGroup.group.pensioned }
        const migration = ClientCapabilities.bind(
            ClientCapabilities.under(interestGroupClientCapabilities, 'migration'),
            { authorizerData: { migrateGroup: group } },
        )
        const memberManagement = ClientCapabilities.bind(
            ClientCapabilities.under(interestGroupClientCapabilities, 'members'),
            {
                authorizerData: {
                    addMembers: group,
                    removeMembers: group,
                    setMemberAdmin: group,
                    setMemberTitle: group,
                    destroyMembership: group,
                },
            },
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
                    <Form.Allowed
                        submitter={Submitter.setCapability(
                            PensionGroupSubmitter,
                            ClientCapabilities.under(migration, 'pension'),
                        )}
                    >
                        <div className="mb-6">
                            <h2>Pensjonering</h2>
                            <PensionGroup
                                capability={ClientCapabilities.under(migration, 'pension')}
                                groupId={interestGroup.groupId}
                                groupName={interestGroup.name}
                                pensioned={interestGroup.group.pensioned}
                                currentOmegaOrder={currentOrder.order}
                            />
                        </div>
                    </Form.Allowed>
                )}
                {expanded && (
                    <Form.Allowed anyOf={[
                        Submitter.setCapability(
                            AddGroupMembersSubmitter,
                            ClientCapabilities.under(memberManagement, 'addMembers'),
                        ),
                        Submitter.setCapability(
                            RemoveGroupMembersSubmitter,
                            ClientCapabilities.under(memberManagement, 'removeMembers'),
                        ),
                    ]}>
                        <div className="mb-6">
                            <h2>Administrer medlemmer</h2>
                            <ManageGroupMembers
                                capabilities={memberManagement}
                                groupId={interestGroup.groupId}
                                groupOrder={expanded.order}
                                orders={groupMembersByOrder(members, expanded.order)}
                            />
                        </div>
                    </Form.Allowed>
                )}
                {expanded && (
                    <Form.Allowed
                        submitter={Submitter.setCapability(
                            MigrateGroupSubmitter,
                            ClientCapabilities.under(migration, 'migrateGroup'),
                        )}
                    >
                        <div className="mb-6">
                            <h2>Migrering</h2>
                            <MigrateGroup
                                capability={ClientCapabilities.under(migration, 'migrateGroup')}
                                groupId={interestGroup.groupId}
                                groupOrder={expanded.order}
                                currentOmegaOrder={currentOrder.order}
                                candidates={activeMembersOfGroupOrder.map(member => ({
                                    userId: member.userId,
                                    name: `${member.user.firstname} ${member.user.lastname}`,
                                    title: member.title,
                                    admin: member.admin,
                                }))}
                            />
                        </div>
                    </Form.Allowed>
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
