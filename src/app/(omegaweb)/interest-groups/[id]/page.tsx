import {
    destroyInterestGroupMembershipAction,
    addInterestGroupMembersAction,
    migrateInterestGroupAction,
    removeInterestGroupMembersAction,
    setInterestGroupMemberAdminAction,
    setInterestGroupMemberTitleAction,
    pensionInterestGroupAction,
} from '@/services/groups/interestGroups/actions'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { interestGroupAuth } from '@/services/groups/interestGroups/auth'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import MigrateGroup from '@/components/Group/MigrateGroup'
import ManageGroupMembers from '@/components/Group/ManageGroupMembers'
import PensionGroup from '@/components/Group/PensionGroup'
import { groupMembersByOrder } from '@/components/Group/groupMembersByOrder'
import UserCard from '@/components/User/UserCard'
import WithGroups from '@/components/Group/WithGroups'
import PopUpProvider from '@/contexts/PopUp'
import Skeleton from '@/components/UI/Skeleton'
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
    capabilities: (data) => ({
        canMigrate: interestGroupAuth.migrateGroup.data({
            groupId: data.interestGroup.groupId,
        }),
        canAddMembers: interestGroupAuth.addMembers.data({
            groupId: data.interestGroup.groupId,
        }),
        canSetMemberAdmin: interestGroupAuth.setMemberAdmin.data({
            groupId: data.interestGroup.groupId,
        }),
        canSetMemberTitle: interestGroupAuth.setMemberTitle.data({
            groupId: data.interestGroup.groupId,
        }),
        canPension: interestGroupAuth.pension,
        canRemoveMembers: interestGroupAuth.removeMembers.data({
            groupId: data.interestGroup.groupId,
        }),
        canDestroyMembership: interestGroupAuth.destroyMembership.data({
            groupId: data.interestGroup.groupId,
        }),
    }),
    metadata: (data) => ({ title: data.interestGroup.name }),
    render: ({ data, capabilities }) => {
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
                {capabilities.canPension.authorized && expanded && (
                    <div className="mb-6">
                        <h2>Pensjonering</h2>
                        <PensionGroup
                            groupId={interestGroup.groupId}
                            groupName={interestGroup.name}
                            pensioned={interestGroup.group.pensioned}
                            currentOmegaOrder={currentOrder.order}
                            pensionGroupAction={pensionInterestGroupAction}
                        />
                    </div>
                )}
                {!interestGroup.group.pensioned && expanded
                    && (capabilities.canAddMembers.authorized || capabilities.canRemoveMembers.authorized) && (
                    <div className="mb-6">
                        <h2>Administrer medlemmer</h2>
                        <WithGroups
                            when={capabilities.canAddMembers.authorized}
                            fallback={<Skeleton className="h-80 w-full" />}
                        >
                            <PopUpProvider>
                                <ManageGroupMembers
                                    groupId={interestGroup.groupId}
                                    groupOrder={expanded.order}
                                    orders={groupMembersByOrder(members, expanded.order)}
                                    addMembersAction={
                                        capabilities.canAddMembers.authorized ? addInterestGroupMembersAction : undefined
                                    }
                                    setMemberAdminAction={
                                        capabilities.canSetMemberAdmin.authorized
                                            ? setInterestGroupMemberAdminAction
                                            : undefined
                                    }
                                    setMemberTitleAction={
                                        capabilities.canSetMemberTitle.authorized
                                            ? setInterestGroupMemberTitleAction
                                            : undefined
                                    }
                                    removeMembersAction={
                                        capabilities.canRemoveMembers.authorized
                                            ? removeInterestGroupMembersAction
                                            : undefined
                                    }
                                    destroyMembershipAction={
                                        capabilities.canDestroyMembership.authorized
                                            ? destroyInterestGroupMembershipAction
                                            : undefined
                                    }
                                />
                            </PopUpProvider>
                        </WithGroups>
                    </div>
                )}
                {!interestGroup.group.pensioned && capabilities.canMigrate.authorized && expanded && (
                    <div className="mb-6">
                        <h2>Migrering</h2>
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
                            migrateGroupAction={migrateInterestGroupAction}
                        />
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
