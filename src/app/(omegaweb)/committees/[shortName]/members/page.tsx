import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { serverPage } from '@/app/ServerPage'
import UserCard from '@/components/User/UserCard'
import { relationshipStatusesFor } from '@/components/User/relationshipStatusesFor'

const { page, generateMetadata } = serverPage({
    route: committeeRoutes.committee.members,
    operation: async ({ params, session }) => {
        const committee = await getCommittee(params.shortName)
        const members = await committeeServerCapabilities.groupType.readMembers({
            params: {
                groupId: committee.groupId,
            }
        })
        return { members, relationshipStatuses: await relationshipStatusesFor(session, members) }
    },
    render: ({ data: { members, relationshipStatuses } }) => {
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
            <h2>Historiske medlemskap</h2>

            {ordersSorted.map((order) =>
                <div key={order}>
                    <h3 className="text-center text-l">{order}. Orden</h3>
                    <hr />
                    <div className="w-full grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-2">
                        {membersGroupedByOrder[parseInt(order, 10)].map((member, i) => (
                            <UserCard
                                key={i}
                                user={member.user}
                                subText={member.title}
                                relationshipStatus={relationshipStatuses[member.userId]}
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
