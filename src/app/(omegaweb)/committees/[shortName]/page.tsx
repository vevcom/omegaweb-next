import getCommittee from './getCommittee'
import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import CmsParagraph from '@/components/Cms/CmsParagraph/CmsParagraph'
import SocialIcons, { socialIconsOnPageClassName } from '@/components/SocialIcons/SocialIcons'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import UserCard from '@/components/User/UserCard'
import { relationshipStatusesFor } from '@/components/User/relationshipStatusesFor'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: committeeRoutes.committee,
    operation: async ({ params, session }) => {
        const committee = await getCommittee(params.shortName)

        const [paragraph, members] = await Promise.all([
            committeeServerCapabilities.readParagraph({ params: { shortName: committee.shortName } }),
            committeeServerCapabilities.groupType.readMembers({
                params: {
                    groupId: committee.groupId,
                    active: true,
                },
            }),
        ])

        const relationshipStatuses = await relationshipStatusesFor(session, members)

        return { committee, paragraph, members, relationshipStatuses }
    },
    metadata: (data) => ({ title: data.committee.name }),
    render: ({ data }) => (
        <div>
            <CmsParagraph
                cmsParagraph={data.paragraph}
                capability={ClientCapabilities.bind(
                    ClientCapabilities.under(committeeClientCapabilities, 'updateParagraphContent'),
                    {
                        implementationParams: { shortName: data.committee.shortName },
                        authorizerData: { groupId: data.committee.groupId, pensioned: data.committee.group.pensioned },
                    },
                )}
            />

            <SocialIcons
                socialIcons={data.committee.socialIcons}
                owner={data.committee.name}
                capability={ClientCapabilities.bind(
                    ClientCapabilities.under(committeeClientCapabilities, 'updateSocialIcons'),
                    {
                        implementationParams: { committeeId: data.committee.id },
                        authorizerData: { groupId: data.committee.groupId, pensioned: data.committee.group.pensioned },
                    },
                )}
                className={`
                    ${socialIconsOnPageClassName}
                    my-2
                `}
            />

            <h2>Komitémedlemmer</h2>
            <div className="w-full grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-2">
                {data.members.map((member, i) => <UserCard
                    key={i}
                    user={member.user}
                    subText={member.title}
                    relationshipStatus={data.relationshipStatuses[member.userId]}
                />)}
            </div>
        </div>
    ),
})

export default page
export { generateMetadata }
