import { InterestGroupMigrateGroupSubmitter, InterestGroupPensionSubmitter } from './interestGroupMigrationSubmitters'
import {
    destroyInterestGroupMembershipAction,
    addInterestGroupMembersAction,
    removeInterestGroupMembersAction,
    setInterestGroupMemberAdminAction,
    setInterestGroupMemberTitleAction,
} from '@/capabilities/groups/interestGroups/actions'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { interestGroupAuth } from '@/services/groups/interestGroups/auth'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import MigrateGroup from '@/components/Group/MigrateGroup'
import ManageGroupMembers from '@/components/Group/ManageGroupMembers'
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
            migrate: { capability: interestGroupCapabilities.migration.migrateGroup, authorizerData: group },
            addMembers: interestGroupAuth.addMembers.data(group),
            setMemberAdmin: interestGroupAuth.setMemberAdmin.data(group),
            setMemberTitle: interestGroupAuth.setMemberTitle.data(group),
            pension: { capability: interestGroupCapabilities.migration.pension },
            removeMembers: interestGroupAuth.removeMembers.data(group),
            destroyMembership: interestGroupAuth.destroyMembership.data(group),
        }
    },
    metadata: (data) => ({ title: data.interestGroup.name }),
    render: ({ data, allowed }) => {
        const { interestGroup, members, expanded, currentOrder } = data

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
                {allowed.pension.authorized && expanded && (
                    <div className="mb-6">
                        <h2>Pensjonering</h2>
                        <InterestGroupPensionSubmitter>
                            <PensionGroup
                                groupId={interestGroup.groupId}
                                groupName={interestGroup.name}
                                pensioned={interestGroup.group.pensioned}
                                currentOmegaOrder={currentOrder.order}
                            />
                        </InterestGroupPensionSubmitter>
                    </div>
                )}
                {expanded && (allowed.addMembers.authorized || allowed.removeMembers.authorized) && (
                    <div className="mb-6">
                        <h2>Administrer medlemmer</h2>
                        <ManageGroupMembers
                            groupId={interestGroup.groupId}
                            groupOrder={expanded.order}
                            orders={groupMembersByOrder(members, expanded.order)}
                            addMembersAction={
                                allowed.addMembers.authorized ? addInterestGroupMembersAction : undefined
                            }
                            setMemberAdminAction={
                                allowed.setMemberAdmin.authorized
                                    ? setInterestGroupMemberAdminAction
                                    : undefined
                            }
                            setMemberTitleAction={
                                allowed.setMemberTitle.authorized
                                    ? setInterestGroupMemberTitleAction
                                    : undefined
                            }
                            removeMembersAction={
                                allowed.removeMembers.authorized
                                    ? removeInterestGroupMembersAction
                                    : undefined
                            }
                            destroyMembershipAction={
                                allowed.destroyMembership.authorized
                                    ? destroyInterestGroupMembershipAction
                                    : undefined
                            }
                        />
                    </div>
                )}
                {allowed.migrate.authorized && expanded && (
                    <div className="mb-6">
                        <h2>Migrering</h2>
                        <InterestGroupMigrateGroupSubmitter
                            authorizerData={{ groupId: interestGroup.groupId, pensioned: interestGroup.group.pensioned }}
                        >
                            <MigrateGroup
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
                        </InterestGroupMigrateGroupSubmitter>
                    </div>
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
