import { interestGroupMigrationClientCapabilities } from './interestGroupMigrationClientCapabilities'
import { interestGroupMemberClientCapabilities } from './interestGroupMemberClientCapabilities'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { allowedToJsObject } from '@/auth/authorizer/capabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { Form } from '@/components/Form/Declared/BoundForm'
import { MigrateGroupSubSubmitter, PensionGroupSubSubmitter } from '@/components/Group/GroupMigrationSubmitters'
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
    capabilities: ({ interestGroup }) => {
        const group = { groupId: interestGroup.groupId, pensioned: interestGroup.group.pensioned }
        return {
            addMembers: { capability: interestGroupCapabilities.members.addMembers, authorizerData: group },
            removeMembers: { capability: interestGroupCapabilities.members.removeMembers, authorizerData: group },
            setMemberAdmin: { capability: interestGroupCapabilities.members.setMemberAdmin, authorizerData: group },
            setMemberTitle: { capability: interestGroupCapabilities.members.setMemberTitle, authorizerData: group },
            destroyMembership: {
                capability: interestGroupCapabilities.members.destroyMembership,
                authorizerData: group,
            },
        }
    },
    metadata: (data) => ({ title: data.interestGroup.name }),
    render: ({ data, allowed }) => {
        const { interestGroup, members, expanded, currentOrder } = data
        const group = { groupId: interestGroup.groupId, pensioned: interestGroup.group.pensioned }
        const migration = Form.bind(
            interestGroupMigrationClientCapabilities,
            { authorizerData: { migrateGroup: group } },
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
                    <Form.Allowed submitter={Form.implement(PensionGroupSubSubmitter, Form.under(migration, 'pension'))}>
                        <div className="mb-6">
                            <h2>Pensjonering</h2>
                            <PensionGroup
                                capability={Form.under(migration, 'pension')}
                                groupId={interestGroup.groupId}
                                groupName={interestGroup.name}
                                pensioned={interestGroup.group.pensioned}
                                currentOmegaOrder={currentOrder.order}
                            />
                        </div>
                    </Form.Allowed>
                )}
                {expanded && (allowed.addMembers.authorized || allowed.removeMembers.authorized) && (
                    <div className="mb-6">
                        <h2>Administrer medlemmer</h2>
                        <ManageGroupMembers
                            capabilities={Form.bind(interestGroupMemberClientCapabilities, {
                                authorizerData: {
                                    addMembers: group,
                                    removeMembers: group,
                                    setMemberAdmin: group,
                                    setMemberTitle: group,
                                    destroyMembership: group,
                                },
                            })}
                            allowed={allowedToJsObject(allowed)}
                            groupId={interestGroup.groupId}
                            groupOrder={expanded.order}
                            orders={groupMembersByOrder(members, expanded.order)}
                        />
                    </div>
                )}
                {expanded && (
                    <Form.Allowed
                        submitter={Form.implement(MigrateGroupSubSubmitter, Form.under(migration, 'migrateGroup'))}
                    >
                        <div className="mb-6">
                            <h2>Migrering</h2>
                            <MigrateGroup
                                capability={Form.under(migration, 'migrateGroup')}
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
