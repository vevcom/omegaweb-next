import getCommittee from './getCommittee'
import { CommitteeParagraphSubmitter } from './committeeParagraphSubmitter'
import { committeeOperations } from '@/services/groups/committees/operations'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import CmsParagraph from '@/components/Cms/CmsParagraph/CmsParagraph'
import { ParagraphEditor } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import UserCard from '@/components/User/UserCard'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

export type PropTypes = {
    params: Promise<{
        shortName: string
    }>
}

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ shortName: string }>) => {
        const committee = await getCommittee(params.shortName)

        const [paragraph, members] = await Promise.all([
            committeeOperations.readParagraph({ params: { shortName: committee.shortName } }),
            committeeOperations.readMembers({
                params: {
                    groupId: committee.groupId,
                    active: true,
                },
            }),
        ])

        return { committee, paragraph, members }
    },
    capabilities: (data) => ({
        editCommitteeParagraph: {
            capability: committeeCapabilities.updateParagraphContent,
            authorizerData: { groupId: data.committee.groupId, pensioned: data.committee.group.pensioned },
        },
    }),
    metadata: (data) => ({ title: data.committee.name }),
    render: ({ data, allowed }) => (
        <div>
            <CmsParagraph
                allowed={{ edit: allowed.editCommitteeParagraph }}
                cmsParagraph={data.paragraph}
                editor={
                    <CommitteeParagraphSubmitter
                        implementationParams={{ shortName: data.committee.shortName }}
                        authorizerData={{ groupId: data.committee.groupId, pensioned: data.committee.group.pensioned }}
                    >
                        <ParagraphEditor cmsParagraph={data.paragraph} />
                    </CommitteeParagraphSubmitter>
                }
            />

            <h2>Komitémedlemmer</h2>
            <div className="w-full grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-2">
                {data.members.map((member, i) => <UserCard
                    key={i}
                    user={member.user}
                    subText={member.title}
                />)}
            </div>
        </div>
    ),
})

export default page
export { generateMetadata }
