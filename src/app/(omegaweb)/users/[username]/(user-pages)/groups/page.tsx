import Card from '@/components/UI/Card'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import SimpleTable from '@/components/Table/SimpleTable'
import { groupTypesConfig } from '@/services/groups/constants'
import { omegaMembershipGroupCapabilities } from '@/capabilities/groups/omegaMembershipGroups/capabilities'
import { classCapabilities } from '@/capabilities/groups/classes/capabilities'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'
import { classOperations } from '@/services/groups/classes/operations'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { revueSubGroupOperations } from '@/services/groups/revueSubGroups/operations'
import { serverPage } from '@/app/ServerPage'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import type { PageOperationArgs } from '@/app/ServerPage'

// Each group type guards the memberships in it on its own, so the page shows the types the
// session may read and leaves the rest out.
const groupTypes = [
    {
        type: 'OMEGA_MEMBERSHIP_GROUP',
        capability: omegaMembershipGroupCapabilities.groupType.readMembershipsOfUser,
        readMemberships: omegaMembershipGroupOperations.readMembershipsOfUser,
    },
    {
        type: 'CLASS',
        capability: classCapabilities.groupType.readMembershipsOfUser,
        readMemberships: classOperations.readMembershipsOfUser,
    },
    {
        type: 'STUDY_PROGRAMME',
        capability: studyProgrammeCapabilities.groupType.readMembershipsOfUser,
        readMemberships: studyProgrammeOperations.readMembershipsOfUser,
    },
    {
        type: 'COMMITTEE',
        capability: committeeCapabilities.groupType.readMembershipsOfUser,
        readMemberships: committeeOperations.readMembershipsOfUser,
    },
    {
        type: 'INTEREST_GROUP',
        capability: interestGroupCapabilities.groupType.readMembershipsOfUser,
        readMemberships: interestGroupOperations.readMembershipsOfUser,
    },
    {
        type: 'MANUAL_GROUP',
        capability: manualGroupCapabilities.groupType.readMembershipsOfUser,
        readMemberships: manualGroupOperations.readMembershipsOfUser,
    },
    {
        type: 'REVUE_SUB_GROUP',
        capability: revueSubGroupCapabilities.groupType.readMembershipsOfUser,
        readMemberships: revueSubGroupOperations.readMembershipsOfUser,
    },
] as const

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'groups', session)
        const userId = profile.user.id

        return Promise.all(groupTypes
            .filter(({ capability }) => runCapabilities(session, {
                canRead: { capability, authorizerData: { userId } },
            }).canRead.authorized)
            .map(async ({ type, readMemberships }) => ({
                type,
                memberships: await readMemberships({ params: { userId } }),
            })))
    },
    render: ({ data: sections }) => (
        <Card>
            <h2>Grupper</h2>
            {sections.map(({ type, memberships }) =>
                <section key={type} className="mt-(--card-padding) overflow-x-auto">
                    <h3>{groupTypesConfig[type].namePlural}</h3>
                    {memberships.length === 0 ? (
                        <p className="text-base-content/80">Ingen medlemskap.</p>
                    ) : (
                        <SimpleTable
                            header={['Gruppe', 'Orden', 'Status']}
                            body={memberships.map(membership => [
                                <>
                                    {membership.groupName}
                                    <span className="block text-base-content/80 text-s">{membership.title}</span>
                                </>,
                                membership.order,
                                <>
                                    {membership.active ? 'Aktiv' : 'Inaktiv'}
                                    {membership.admin && (
                                        <span className="block text-base-content/80 text-s">Administrator</span>
                                    )}
                                </>,
                            ])}
                        />
                    )}
                </section>
            )}
        </Card>
    ),
})

export default page
export { generateMetadata }
