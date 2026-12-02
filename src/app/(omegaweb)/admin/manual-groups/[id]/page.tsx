import { ManualGroupMigrateGroupSubmitter, ManualGroupPensionSubmitter } from './manualGroupMigrationSubmitters'
import {
    destroyManualGroupMembershipAction,
    addManualGroupMembersAction,
    removeManualGroupMembersAction,
    setManualGroupMemberAdminAction,
    setManualGroupMemberTitleAction,
} from '@/services/groups/manualGroups/actions'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { manualGroupAuth } from '@/services/groups/manualGroups/auth'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import MigrateGroup from '@/components/Group/MigrateGroup'
import ManageGroupMembers from '@/components/Group/ManageGroupMembers'
import PensionGroup from '@/components/Group/PensionGroup'
import { groupMembersByOrder } from '@/components/Group/groupMembersByOrder'
import { notFound } from 'next/navigation'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ id: string }>) => {
        const id = Number(params.id)
        if (!Number.isInteger(id)) notFound()

        const manualGroup = await manualGroupOperations.read({ params: { id } })

        // The page reads the group's members, so it is guarded by `readMembers` rather than `read`:
        // `MANUAL_GROUP_USE` is a default permission, held by a visitor with no session at all.
        const members = await manualGroupOperations.readMembers({ params: { groupId: manualGroup.groupId } })

        const [expandedGroups, currentOrder] = await Promise.all([
            manualGroupOperations.readExpanded({}),
            omegaOrderOperations.readCurrent({}),
        ])

        const expanded = expandedGroups.find(group => group.id === manualGroup.groupId)
        if (!expanded) notFound()

        return { manualGroup, expanded, members, currentOrder }
    },
    capabilities: ({ manualGroup }) => {
        const group = { groupId: manualGroup.groupId, pensioned: manualGroup.group.pensioned }
        return {
            migrate: { capability: manualGroupCapabilities.migration.migrateGroup, authorizerData: group },
            addMembers: manualGroupAuth.addMembers.data(group),
            setMemberAdmin: manualGroupAuth.setMemberAdmin.data(group),
            setMemberTitle: manualGroupAuth.setMemberTitle.data(group),
            pension: { capability: manualGroupCapabilities.migration.pension },
            removeMembers: manualGroupAuth.removeMembers.data(group),
            destroyMembership: manualGroupAuth.destroyMembership.data(group),
        }
    },
    metadata: (data) => ({ title: data.manualGroup.name }),
    render: ({ data, allowed }) => {
        const { manualGroup, expanded, members, currentOrder } = data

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

                    {allowed.pension.authorized && (
                        <div className="[&_h2]:mb-2">
                            <h2>Pensjonering</h2>
                            <ManualGroupPensionSubmitter>
                                <PensionGroup
                                    groupId={manualGroup.groupId}
                                    groupName={manualGroup.name}
                                    pensioned={manualGroup.group.pensioned}
                                    currentOmegaOrder={currentOrder.order}
                                />
                            </ManualGroupPensionSubmitter>
                        </div>
                    )}

                    {(allowed.addMembers.authorized || allowed.removeMembers.authorized) && (
                        <div className="[&_h2]:mb-2">
                            <h2>Medlemmer</h2>
                            <ManageGroupMembers
                                groupId={manualGroup.groupId}
                                groupOrder={expanded.order}
                                orders={groupMembersByOrder(members, expanded.order)}
                                addMembersAction={
                                    allowed.addMembers.authorized ? addManualGroupMembersAction : undefined
                                }
                                setMemberAdminAction={
                                    allowed.setMemberAdmin.authorized ? setManualGroupMemberAdminAction : undefined
                                }
                                setMemberTitleAction={
                                    allowed.setMemberTitle.authorized ? setManualGroupMemberTitleAction : undefined
                                }
                                removeMembersAction={
                                    allowed.removeMembers.authorized ? removeManualGroupMembersAction : undefined
                                }
                                destroyMembershipAction={
                                    allowed.destroyMembership.authorized
                                        ? destroyManualGroupMembershipAction
                                        : undefined
                                }
                            />
                        </div>
                    )}

                    {allowed.migrate.authorized && (
                        <div className="[&_h2]:mb-2">
                            <h2>Migrering</h2>
                            <ManualGroupMigrateGroupSubmitter
                                authorizerData={{ groupId: manualGroup.groupId, pensioned: manualGroup.group.pensioned }}
                            >
                                <MigrateGroup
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
                            </ManualGroupMigrateGroupSubmitter>
                        </div>
                    )}
                </div>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
