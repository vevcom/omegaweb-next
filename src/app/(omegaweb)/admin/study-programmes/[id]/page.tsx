import {
    destroyStudyProgrammeMembershipAction,
    addStudyProgrammeMembersAction,
    removeStudyProgrammeMembersAction,
} from '@/services/groups/studyProgrammes/actions'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'
import { studyProgrammeAuth } from '@/services/groups/studyProgrammes/auth'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import ManageGroupMembers from '@/components/Group/ManageGroupMembers'
import { groupMembersByOrder } from '@/components/Group/groupMembersByOrder'
import { ClassLevelConfig } from '@/services/groups/constants'
import WithGroups from '@/components/Group/WithGroups'
import PopUpProvider from '@/contexts/PopUp'
import Skeleton from '@/components/UI/Skeleton'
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
    capabilities: (data) => ({
        canAddMembers: studyProgrammeAuth.addMembers.data({
            groupId: data.studyProgramme.groupId,
        }),
        canRemoveMembers: studyProgrammeAuth.removeMembers.data({
            groupId: data.studyProgramme.groupId,
        }),
        canDestroyMembership: studyProgrammeAuth.destroyMembership.data({
            groupId: data.studyProgramme.groupId,
        }),
    }),
    metadata: (data) => ({ title: data.studyProgramme.name }),
    render: ({ data, capabilities }) => {
        const { studyProgramme, expanded, members } = data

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

                    {(capabilities.canAddMembers.authorized || capabilities.canRemoveMembers.authorized) && (
                        <WithGroups
                            when={capabilities.canAddMembers.authorized}
                            fallback={<Skeleton className="h-80 w-full" />}
                        >
                            <PopUpProvider>
                                <ManageGroupMembers
                                    groupId={studyProgramme.groupId}
                                    groupOrder={expanded.order}
                                    orders={groupMembersByOrder(members, expanded.order)}
                                    addMembersAction={
                                        capabilities.canAddMembers.authorized ? addStudyProgrammeMembersAction : undefined
                                    }
                                    removeMembersAction={
                                        capabilities.canRemoveMembers.authorized
                                            ? removeStudyProgrammeMembersAction
                                            : undefined
                                    }
                                    destroyMembershipAction={
                                        capabilities.canDestroyMembership.authorized
                                            ? destroyStudyProgrammeMembershipAction
                                            : undefined
                                    }
                                    keepsEarlierOrdersActive
                                />
                            </PopUpProvider>
                        </WithGroups>
                    )}
                </div>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
