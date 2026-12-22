import UpdateCommitteeForm from './UpdateCommitteeForm'
import { UpdateCommitteeLogoSubmitter, UpdateCommitteeSubmitter } from './CommitteeSubmitters'
import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import Image from '@/components/Image/Image'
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
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
import { committeeOperations } from '@/services/groups/committees/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { licenseOperations } from '@/services/licenses/operations'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const sectionClassName = `
    flex flex-col gap-4 p-4 rounded-round layer
    [&>h3]:m-0 [&>h3]:pb-2 [&>h3]:border-b [&>h3]:border-base-300 [&>h3]:text-l [&>h3]:font-bold
`

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ shortName: string }>) => {
        const committee = await getCommittee(params.shortName)

        // Every membership, not just the active ones of the current order: the management UI can
        // address any order the committee has memberships in.
        const [expandedGroups, members, currentOrder, licenses] = await Promise.all([
            committeeOperations.readExpanded({}),
            committeeOperations.readMembers({ params: { groupId: committee.groupId } }),
            omegaOrderOperations.readCurrent({}),
            licenseOperations.readAll({}),
        ])

        const expanded = expandedGroups.find(group => group.id === committee.groupId)

        return { committee, expanded, members, currentOrder, licenses }
    },
    metadata: (data) => ({ title: `Administrer ${data.committee.name}` }),
    render: ({ data }) => {
        const { committee, expanded, members, currentOrder, licenses } = data
        const group = { groupId: committee.groupId, pensioned: committee.group.pensioned }
        const migration = ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'migration'), {
            authorizerData: { migrateGroup: group },
        })
        const memberManagement = ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'members'), {
            authorizerData: {
                addMembers: group,
                removeMembers: group,
                setMemberAdmin: group,
                setMemberTitle: group,
                destroyMembership: group,
            },
        })

        // Only the active members of the committee's own order can be carried into the next one.
        const membersOfGroupOrder = members.filter(
            member => member.active && member.order === expanded?.order
        )

        return (
            <div className="flex flex-col gap-6 min-h-[500px]">
                <header className="
                    flex flex-col gap-2
                    [&_h2]:m-0
                ">
                    <h2>Administrer {committee.name}</h2>
                    <div className="flex flex-wrap gap-6 text-base-content/80 text-s">
                        <span>Kortnavn: {committee.shortName}</span>
                        {expanded && <span>Orden: {expanded.order}</span>}
                        {expanded && <span>Aktive medlemmer: {expanded.members}</span>}
                    </div>
                </header>

                <Form.Allowed submitter={Submitter.bind(UpdateCommitteeSubmitter, {
                    authorizerData: { pensioned: committee.group.pensioned },
                })}>
                    <section className={sectionClassName}>
                        <h3>Navn</h3>
                        <UpdateCommitteeForm
                            id={committee.id}
                            name={committee.name}
                            shortName={committee.shortName}
                            pensioned={committee.group.pensioned}
                        />
                    </section>
                </Form.Allowed>

                {!committee.group.pensioned && <section className={sectionClassName}>
                    <h3>Logo</h3>
                    <div className="
                        grid grid-cols-[auto_minmax(16rem,24rem)] items-start gap-6
                        max-mobile:grid-cols-1
                    ">
                        <Image image={committee.logoImage} width={300} />
                        <Form.Form
                            submitter={Submitter.bind(UpdateCommitteeLogoSubmitter, {
                                params: { shortName: committee.shortName },
                                authorizerData: group,
                            })}
                            defaultValues={{ imageLicenseId: null }}
                            title="Endre komitélogo"
                            submitText="Last opp"
                            refreshOnSuccess
                            props={{ licenses: licenseOptions(licenses) }}
                        />
                    </div>
                </section>}

                <Form.Allowed
                    submitter={Submitter.setCapability(
                        PensionGroupSubmitter,
                        ClientCapabilities.under(migration, 'pension'),
                    )}
                >
                    <section className={sectionClassName}>
                        <h3>Pensjonering</h3>
                        <PensionGroup
                            capability={ClientCapabilities.under(migration, 'pension')}
                            groupId={committee.groupId}
                            groupName={committee.name}
                            pensioned={committee.group.pensioned}
                            currentOmegaOrder={currentOrder.order}
                        />
                    </section>
                </Form.Allowed>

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
                        <section className={sectionClassName}>
                            <h3>Medlemmer</h3>
                            <ManageGroupMembers
                                capabilities={memberManagement}
                                reorder={ClientCapabilities.bind(
                                    ClientCapabilities.under(committeeClientCapabilities, 'reorderMembers'),
                                    { authorizerData: group },
                                )}
                                groupId={committee.groupId}
                                groupOrder={expanded.order}
                                orders={groupMembersByOrder(members, expanded.order)}
                            />
                        </section>
                    </Form.Allowed>
                )}

                {expanded && (
                    <Form.Allowed
                        submitter={Submitter.setCapability(
                            MigrateGroupSubmitter,
                            ClientCapabilities.under(migration, 'migrateGroup'),
                        )}
                    >
                        <section className={sectionClassName}>
                            <h3>Migrering</h3>
                            <MigrateGroup
                                capability={ClientCapabilities.under(migration, 'migrateGroup')}
                                groupId={committee.groupId}
                                groupOrder={expanded.order}
                                currentOmegaOrder={currentOrder.order}
                                candidates={membersOfGroupOrder.map(member => ({
                                    userId: member.userId,
                                    name: `${member.user.firstname} ${member.user.lastname}`,
                                    title: member.title,
                                    admin: member.admin,
                                }))}
                            />
                        </section>
                    </Form.Allowed>
                )}
            </div>
        )
    },
})

export default page
export { generateMetadata }
