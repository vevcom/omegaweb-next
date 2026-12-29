import UpdateCommitteeForm from './UpdateCommitteeForm'
import { UpdateCommitteeLogoSubmitter, UpdateCommitteeSubmitter } from './CommitteeSubmitters'
import { texts } from './texts'
import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import Image from '@/components/Image/Image'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { groupMembersAuthorizerData } from '@/components/Group/groupMembersAuthorizerData'
import { ManageGroupMembers } from '@/components/Group/ManageGroupMembers'
import MigrateGroup from '@/components/Group/MigrateGroup'
import PensionGroup from '@/components/Group/PensionGroup'
import { groupMembersByOrder } from '@/components/Group/groupMembersByOrder'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import { omegaOrderServerCapabilities } from '@/capabilities/omegaOrder/serverCapabilities'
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
        const [expandedGroups, members, currentOrder] = await Promise.all([
            committeeServerCapabilities.groupType.readExpanded({}),
            committeeServerCapabilities.groupType.readMembers({ params: { groupId: committee.groupId } }),
            omegaOrderServerCapabilities.readCurrent({}),
        ])

        const expanded = expandedGroups.find(group => group.id === committee.groupId)

        return { committee, expanded, members, currentOrder }
    },
    capabilities: ({ committee }) => ({
        addMembers: {
            capability: committeeCapabilities.members.addMembers,
            authorizerData: { groupId: committee.groupId, pensioned: committee.group.pensioned },
        },
    }),
    metadata: (data) => ({ title: texts.administrate(data.committee.name) }),
    render: ({ data, allowed, pickText }) => {
        const { committee, expanded, members, currentOrder } = data
        const group = { groupId: committee.groupId, pensioned: committee.group.pensioned }
        const migration = ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'migration'), {
            authorizerData: { migrateGroup: group },
        })
        const memberManagement = ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'members'), {
            authorizerData: groupMembersAuthorizerData(group),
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
                    <h2>{pickText(texts.administrate(committee.name))}</h2>
                    <div className="flex flex-wrap gap-6 text-base-content/80 text-s">
                        <span>{pickText(texts.shortName)}: {committee.shortName}</span>
                        {expanded && <span>{pickText(texts.order)}: {expanded.order}</span>}
                        {expanded && <span>{pickText(texts.activeMembers)}: {expanded.members}</span>}
                    </div>
                </header>

                <Form.Allowed submitter={Submitter.bind(UpdateCommitteeSubmitter, {
                    authorizerData: { pensioned: committee.group.pensioned },
                })}>
                    <section className={sectionClassName}>
                        <h3>{pickText(texts.name)}</h3>
                        <UpdateCommitteeForm
                            id={committee.id}
                            name={committee.name}
                            shortName={committee.shortName}
                            pensioned={committee.group.pensioned}
                        />
                    </section>
                </Form.Allowed>

                {!committee.group.pensioned && <section className={sectionClassName}>
                    <h3>{pickText(texts.logo)}</h3>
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
                            submitText={texts.upload}
                            refreshOnSuccess
                        />
                    </div>
                </section>}

                <PensionGroup
                    frame={{ as: 'section', className: sectionClassName, heading: <h3>{pickText(texts.pensioning)}</h3> }}
                    capability={ClientCapabilities.under(migration, 'pension')}
                    groupId={committee.groupId}
                    groupName={committee.name}
                    pensioned={committee.group.pensioned}
                    currentOmegaOrder={currentOrder.order}
                />

                {expanded && (
                    <WithGroups when={allowed.addMembers.authorized} fallback={<Skeleton className="h-96 w-full" />}>
                        <ManageGroupMembers
                            frame={{
                                as: 'section',
                                className: sectionClassName,
                                heading: <h3>{pickText(texts.members)}</h3>,
                            }}
                            capabilities={memberManagement}
                            reorder={ClientCapabilities.bind(
                                ClientCapabilities.under(committeeClientCapabilities, 'reorderMembers'),
                                { authorizerData: group },
                            )}
                            groupId={committee.groupId}
                            groupOrder={expanded.order}
                            orders={groupMembersByOrder(members, expanded.order)}
                        />
                    </WithGroups>
                )}

                {expanded && (
                    <MigrateGroup
                        frame={{ as: 'section', className: sectionClassName, heading: <h3>{pickText(texts.migration)}</h3> }}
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
                )}
            </div>
        )
    },
})

export default page
export { generateMetadata }
