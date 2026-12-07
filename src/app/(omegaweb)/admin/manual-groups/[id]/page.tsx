import { manualGroupMigrationClientCapabilities } from './manualGroupMigrationClientCapabilities'
import { manualGroupMemberClientCapabilities } from './manualGroupMemberClientCapabilities'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { allowedToJsObject } from '@/auth/authorizer/capabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { Form } from '@/components/Form/Declared/BoundForm'
import { MigrateGroupSubSubmitter, PensionGroupSubSubmitter } from '@/components/Group/GroupMigrationSubmitters'
import { ManageGroupMembers } from '@/components/Group/ManageGroupMembers'
import MigrateGroup from '@/components/Group/MigrateGroup'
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
            addMembers: { capability: manualGroupCapabilities.members.addMembers, authorizerData: group },
            removeMembers: { capability: manualGroupCapabilities.members.removeMembers, authorizerData: group },
            setMemberAdmin: { capability: manualGroupCapabilities.members.setMemberAdmin, authorizerData: group },
            setMemberTitle: { capability: manualGroupCapabilities.members.setMemberTitle, authorizerData: group },
            destroyMembership: { capability: manualGroupCapabilities.members.destroyMembership, authorizerData: group },
        }
    },
    metadata: (data) => ({ title: data.manualGroup.name }),
    render: ({ data, allowed }) => {
        const { manualGroup, expanded, members, currentOrder } = data
        const group = { groupId: manualGroup.groupId, pensioned: manualGroup.group.pensioned }
        const migration = Form.bind(manualGroupMigrationClientCapabilities, { authorizerData: { migrateGroup: group } })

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

                    <Form.Allowed submitter={Form.implement(PensionGroupSubSubmitter, Form.under(migration, 'pension'))}>
                        <div className="[&_h2]:mb-2">
                            <h2>Pensjonering</h2>
                            <PensionGroup
                                capability={Form.under(migration, 'pension')}
                                groupId={manualGroup.groupId}
                                groupName={manualGroup.name}
                                pensioned={manualGroup.group.pensioned}
                                currentOmegaOrder={currentOrder.order}
                            />
                        </div>
                    </Form.Allowed>

                    {(allowed.addMembers.authorized || allowed.removeMembers.authorized) && (
                        <div className="[&_h2]:mb-2">
                            <h2>Medlemmer</h2>
                            <ManageGroupMembers
                                capabilities={Form.bind(manualGroupMemberClientCapabilities, {
                                    authorizerData: {
                                        addMembers: group,
                                        removeMembers: group,
                                        setMemberAdmin: group,
                                        setMemberTitle: group,
                                        destroyMembership: group,
                                    },
                                })}
                                allowed={allowedToJsObject(allowed)}
                                groupId={manualGroup.groupId}
                                groupOrder={expanded.order}
                                orders={groupMembersByOrder(members, expanded.order)}
                            />
                        </div>
                    )}

                    <Form.Allowed
                        submitter={Form.implement(MigrateGroupSubSubmitter, Form.under(migration, 'migrateGroup'))}
                    >
                        <div className="[&_h2]:mb-2">
                            <h2>Migrering</h2>
                            <MigrateGroup
                                capability={Form.under(migration, 'migrateGroup')}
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
                    </Form.Allowed>
                </div>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
