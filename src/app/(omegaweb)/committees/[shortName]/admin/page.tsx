import UpdateCommitteeForm from './UpdateCommitteeForm'
import { UpdateCommitteeLogoField, UpdateCommitteeLogoSubmitter } from './committeeSubmitters'
import { CommitteeMigrateGroupSubmitter, CommitteePensionSubmitter } from './committeeMigrationSubmitters'
import { CommitteeReorderMembersSubmitter } from './committeeMembersOrderSubmitter'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import Image from '@/components/Image/Image'
import MigrateGroup from '@/components/Group/MigrateGroup'
import ManageGroupMembers from '@/components/Group/ManageGroupMembers'
import PensionGroup from '@/components/Group/PensionGroup'
import { groupMembersByOrder } from '@/components/Group/groupMembersByOrder'
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
import {
    addCommitteeMembersAction,
    destroyCommitteeMembershipAction,
    removeCommitteeMembersAction,
    setCommitteeMemberAdminAction,
    setCommitteeMemberTitleAction,
} from '@/capabilities/groups/committees/actions'
import { committeeOperations } from '@/services/groups/committees/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { licenseOperations } from '@/services/licenses/operations'
import { committeeAuth } from '@/services/groups/committees/auth'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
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
    capabilities: ({ committee }) => {
        const group = { groupId: committee.groupId, pensioned: committee.group.pensioned }
        return {
            update: { capability: committeeCapabilities.update, authorizerData: { pensioned: committee.group.pensioned } },
            editLogo: { capability: committeeCapabilities.updateLogo, authorizerData: group },
            migrate: { capability: committeeCapabilities.migration.migrateGroup, authorizerData: group },
            addMembers: committeeAuth.addMembers.data(group),
            setMemberAdmin: committeeAuth.setMemberAdmin.data(group),
            setMemberTitle: committeeAuth.setMemberTitle.data(group),
            reorderMembers: { capability: committeeCapabilities.reorderMembers, authorizerData: group },
            removeMembers: committeeAuth.removeMembers.data(group),
            destroyMembership: committeeAuth.destroyMembership.data(group),
            pension: { capability: committeeCapabilities.migration.pension },
        }
    },
    metadata: (data) => ({ title: `Administrer ${data.committee.name}` }),
    render: ({ data, allowed }) => {
        const { committee, expanded, members, currentOrder, licenses } = data
        const group = { groupId: committee.groupId, pensioned: committee.group.pensioned }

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

                {allowed.update.authorized && (
                    <section className={sectionClassName}>
                        <h3>Navn</h3>
                        <UpdateCommitteeForm
                            id={committee.id}
                            name={committee.name}
                            shortName={committee.shortName}
                            pensioned={committee.group.pensioned}
                        />
                    </section>
                )}

                {!committee.group.pensioned && <section className={sectionClassName}>
                    <h3>Logo</h3>
                    <div className="
                        grid grid-cols-[auto_minmax(16rem,24rem)] items-start gap-6
                        max-mobile:grid-cols-1
                    ">
                        <Image image={committee.logoImage} width={300} />
                        {
                            allowed.editLogo.authorized && (
                                <UpdateCommitteeLogoSubmitter
                                    params={{ shortName: committee.shortName }}
                                    authorizerData={group}
                                    defaultValues={{ imageLicenseId: null }}
                                    title="Endre komitélogo"
                                    submitText="Last opp"
                                    refreshOnSuccess
                                >
                                    <UpdateCommitteeLogoField kind="string" name="imageName" label="Navn" />
                                    <UpdateCommitteeLogoField kind="string" name="imageAlt" label="Alternativ tekst" />
                                    <UpdateCommitteeLogoField kind="string" name="imageCredit" label="Kreditert" />
                                    <UpdateCommitteeLogoField
                                        kind="select"
                                        name="imageLicenseId"
                                        label="Lisens"
                                        options={licenseOptions(licenses)}
                                    />
                                    <UpdateCommitteeLogoField kind="file" name="imageFile" label="Fil" />
                                </UpdateCommitteeLogoSubmitter>
                            )
                        }
                    </div>
                </section>}

                {allowed.pension.authorized && (
                    <section className={sectionClassName}>
                        <h3>Pensjonering</h3>
                        <CommitteePensionSubmitter>
                            <PensionGroup
                                groupId={committee.groupId}
                                groupName={committee.name}
                                pensioned={committee.group.pensioned}
                                currentOmegaOrder={currentOrder.order}
                            />
                        </CommitteePensionSubmitter>
                    </section>
                )}

                {expanded && (allowed.addMembers.authorized || allowed.removeMembers.authorized) && (
                    <section className={sectionClassName}>
                        <h3>Medlemmer</h3>
                        <CommitteeReorderMembersSubmitter authorizerData={group}>
                            <ManageGroupMembers
                                groupId={committee.groupId}
                                groupOrder={expanded.order}
                                orders={groupMembersByOrder(members, expanded.order)}
                                addMembersAction={
                                    allowed.addMembers.authorized ? addCommitteeMembersAction : undefined
                                }
                                setMemberAdminAction={
                                    allowed.setMemberAdmin.authorized ? setCommitteeMemberAdminAction : undefined
                                }
                                setMemberTitleAction={
                                    allowed.setMemberTitle.authorized ? setCommitteeMemberTitleAction : undefined
                                }
                                removeMembersAction={
                                    allowed.removeMembers.authorized ? removeCommitteeMembersAction : undefined
                                }
                                reordersMembers={allowed.reorderMembers.authorized}
                                destroyMembershipAction={allowed.destroyMembership.authorized
                                    ? destroyCommitteeMembershipAction
                                    : undefined}
                            />
                        </CommitteeReorderMembersSubmitter>
                    </section>
                )}

                {allowed.migrate.authorized && expanded && (
                    <section className={sectionClassName}>
                        <h3>Migrering</h3>
                        <CommitteeMigrateGroupSubmitter authorizerData={group}>
                            <MigrateGroup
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
                        </CommitteeMigrateGroupSubmitter>
                    </section>
                )}
            </div>
        )
    },
})

export default page
export { generateMetadata }
