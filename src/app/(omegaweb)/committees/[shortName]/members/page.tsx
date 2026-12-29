import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import { texts } from '@/app/(omegaweb)/committees/texts'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import { serverPage } from '@/app/ServerPage'
import UserCard from '@/components/User/UserCard'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ shortName: string }>) => {
        const committee = await getCommittee(params.shortName)
        const members = await committeeServerCapabilities.groupType.readMembers({
            params: {
                groupId: committee.groupId,
            }
        })
        return members
    },
    render: ({ data: members, pickText }) => {
        const membersGroupedByOrder = members.reduce((acc, member) => {
            const order = member.order
            if (!acc[order]) {
                acc[order] = []
            }
            acc[order].push(member)
            return acc
        }, {} as Record<number, typeof members>)

        const ordersSorted = Object.keys(membersGroupedByOrder)
            .sort((orderOne, orderTwo) => parseInt(orderTwo, 10) - parseInt(orderOne, 10))

        return <div>
            <h2>{pickText(texts.allMemberships)}</h2>

            {ordersSorted.map((order) =>
                <div key={order}>
                    <h3 className="text-center text-l">{pickText(texts.ofOrder(order))}</h3>
                    <hr />
                    <div className="w-full grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-2">
                        {membersGroupedByOrder[parseInt(order, 10)].map((member, i) => (
                            <UserCard
                                key={i}
                                user={member.user}
                                subText={member.title}
                            />
                        ))}
                    </div>
                </div>
            )}
        </div>
    },
})

export default page
export { generateMetadata }
