import { studyProgrammeClientCapabilities } from '@/capabilities/groups/studyProgrammes/clientCapabilities'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import { ManageGroupMemberships } from '@/components/Group/ManageGroupMembers'
import {
    AddGroupMembersSubmitter,
    RemoveGroupMembersSubmitter,
} from '@/components/Group/GroupMemberManagementSubmitters'
import { groupMembersByOrder } from '@/components/Group/groupMembersByOrder'
import { ClassLevelConfig } from '@/services/groups/constants'
import { notFound } from 'next/navigation'
import type { PageOperationArgs } from '@/app/ServerPage'

/**
 * Administers one study programme's members.
 *
 * Membership normally follows what Feide reports about a user, so this is the exception rather than
 * the rule - someone on a programme Feide does not know about, or someone who should not be on one.
 * A member removed here stays removed: Feide only acts on a programme the first time it reports it.
 */
const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ id: string }>) => {
        const id = Number(params.id)
        if (!Number.isInteger(id)) notFound()

        const studyProgramme = await studyProgrammeOperations.read({ params: { id } })

        const [expandedGroups, members] = await Promise.all([
            studyProgrammeOperations.readExpanded({}),
            studyProgrammeOperations.readMembers({ params: { groupId: studyProgramme.groupId } }),
        ])

        const expanded = expandedGroups.find(group => group.id === studyProgramme.groupId)
        if (!expanded) notFound()

        return { studyProgramme, expanded, members }
    },
    metadata: (data) => ({ title: data.studyProgramme.name }),
    render: ({ data }) => {
        const { studyProgramme, expanded, members } = data
        const memberManagement = ClientCapabilities.bind(
            ClientCapabilities.under(studyProgrammeClientCapabilities, 'members'),
            {
                authorizerData: {
                    addMembers: { groupId: studyProgramme.groupId },
                    removeMembers: { groupId: studyProgramme.groupId },
                    setMemberAdmin: { groupId: studyProgramme.groupId },
                    setMemberTitle: { groupId: studyProgramme.groupId },
                    destroyMembership: { groupId: studyProgramme.groupId },
                },
            },
        )

        return (
            <PageWrapper>
                <div className="flex flex-col gap-6">
                    <div className="flex flex-wrap gap-6 text-base-content/80">
                        <span>Kode: {studyProgramme.code}</span>
                        <span>Orden: {expanded.order}</span>
                        <span>Aktive medlemmer: {expanded.members}</span>
                        <span>
                            Startklasse: {studyProgramme.classLevel
                                ? ClassLevelConfig[studyProgramme.classLevel].name
                                : 'Ikke satt'}
                        </span>
                    </div>

                    <p className="text-base-content/80 max-w-[70ch]">
                        Medlemskap følger normalt det Feide melder om brukeren. Legger du til eller fjerner
                        noen her, blir det stående: Feide legger bare til et studieprogram første gang det
                        blir meldt for brukeren.
                    </p>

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
                        <ManageGroupMemberships
                            capabilities={memberManagement}
                            groupId={studyProgramme.groupId}
                            groupOrder={expanded.order}
                            orders={groupMembersByOrder(members, expanded.order)}
                            keepsEarlierOrdersActive
                        />
                    </Form.Allowed>
                </div>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
