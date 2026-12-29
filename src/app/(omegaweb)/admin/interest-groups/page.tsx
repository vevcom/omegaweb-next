import { interestGroupServerCapabilities } from '@/capabilities/groups/interestGroups/serverCapabilities'
import { omegaOrderServerCapabilities } from '@/capabilities/omegaOrder/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { interestGroupRoutes } from '@/app/(omegaweb)/interest-groups/routes'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import GroupTypeTable from '@/components/Group/GroupTypeTable'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.interestGroups,
    operation: async ({ session }) => {
        await authorizeAdminPage('interest-groups', session)
        const [interestGroups, expandedGroups, currentOrder] = await Promise.all([
            interestGroupServerCapabilities.readMany({}),
            interestGroupServerCapabilities.groupType.readExpanded({}),
            omegaOrderServerCapabilities.readCurrent({}),
        ])
        return { interestGroups, expandedGroups, currentOrder }
    },
    metadata: () => ({ title: 'Interessegrupper' }),
    render: ({ data }) => {
        const rows = data.interestGroups.flatMap(interestGroup => {
            const expanded = data.expandedGroups.find(group => group.id === interestGroup.groupId)
            return expanded ? [{
                key: interestGroup.id,
                name: interestGroup.name,
                order: expanded.order,
                members: expanded.members,
                pensioned: interestGroup.group.pensioned,
                href: interestGroupRoutes.interestGroup(interestGroup).href,
            }] : []
        })

        return (
            <PageWrapper>
                <GroupTypeTable rows={rows} currentOrder={data.currentOrder.order} emptyText="Ingen interessegrupper" />
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
