import { texts } from './texts'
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
import { omegaMembershipGroupServerCapabilities } from '@/capabilities/groups/omegaMembershipGroups/serverCapabilities'
import { classServerCapabilities } from '@/capabilities/groups/classes/serverCapabilities'
import { studyProgrammeServerCapabilities } from '@/capabilities/groups/studyProgrammes/serverCapabilities'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import { interestGroupServerCapabilities } from '@/capabilities/groups/interestGroups/serverCapabilities'
import { manualGroupServerCapabilities } from '@/capabilities/groups/manualGroups/serverCapabilities'
import { revueSubGroupServerCapabilities } from '@/capabilities/groups/revueSubGroups/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import { runCapability } from '@/auth/authorizer/capabilities'
import type { PageOperationArgs } from '@/app/ServerPage'

// Each group type guards the memberships in it on its own, so the page shows the types the
// session may read and leaves the rest out.
const groupTypes = [
    {
        type: 'OMEGA_MEMBERSHIP_GROUP',
        capability: omegaMembershipGroupCapabilities.groupType.readMembershipsOfUser,
        readMemberships: omegaMembershipGroupServerCapabilities.groupType.readMembershipsOfUser,
    },
    {
        type: 'CLASS',
        capability: classCapabilities.groupType.readMembershipsOfUser,
        readMemberships: classServerCapabilities.groupType.readMembershipsOfUser,
    },
    {
        type: 'STUDY_PROGRAMME',
        capability: studyProgrammeCapabilities.groupType.readMembershipsOfUser,
        readMemberships: studyProgrammeServerCapabilities.groupType.readMembershipsOfUser,
    },
    {
        type: 'COMMITTEE',
        capability: committeeCapabilities.groupType.readMembershipsOfUser,
        readMemberships: committeeServerCapabilities.groupType.readMembershipsOfUser,
    },
    {
        type: 'INTEREST_GROUP',
        capability: interestGroupCapabilities.groupType.readMembershipsOfUser,
        readMemberships: interestGroupServerCapabilities.groupType.readMembershipsOfUser,
    },
    {
        type: 'MANUAL_GROUP',
        capability: manualGroupCapabilities.groupType.readMembershipsOfUser,
        readMemberships: manualGroupServerCapabilities.groupType.readMembershipsOfUser,
    },
    {
        type: 'REVUE_SUB_GROUP',
        capability: revueSubGroupCapabilities.groupType.readMembershipsOfUser,
        readMemberships: revueSubGroupServerCapabilities.groupType.readMembershipsOfUser,
    },
] as const

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'groups', session)
        const userId = profile.user.id

        return Promise.all(groupTypes
            .filter(({ capability }) => runCapability(session, { capability, authorizerData: { userId } }).authorized)
            .map(async ({ type, readMemberships }) => ({
                type,
                memberships: await readMemberships({ params: { userId } }),
            })))
    },
    render: ({ data: sections, pickText }) => (
        <Card>
            <h2>{pickText(texts.groups)}</h2>
            {sections.map(({ type, memberships }) =>
                <section key={type} className="mt-(--card-padding) overflow-x-auto">
                    <h3>{pickText(groupTypesConfig[type].namePlural)}</h3>
                    {memberships.length === 0 ? (
                        <p className="text-base-content/80">{pickText(texts.noMemberships)}</p>
                    ) : (
                        <SimpleTable
                            header={[texts.group, texts.order, texts.status]}
                            body={memberships.map(membership => [
                                <>
                                    {membership.groupName}
                                    <span className="block text-base-content/80 text-s">{membership.title}</span>
                                </>,
                                membership.order,
                                <>
                                    {pickText(membership.active ? texts.active : texts.inactive)}
                                    {membership.admin && (
                                        <span className="block text-base-content/80 text-s">
                                            {pickText(texts.administrator)}
                                        </span>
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
