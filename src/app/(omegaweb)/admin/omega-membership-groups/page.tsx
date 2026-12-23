import { omegaMembershipGroupServerCapabilities } from '@/capabilities/groups/omegaMembershipGroups/serverCapabilities'
import { omegaOrderServerCapabilities } from '@/capabilities/omegaOrder/serverCapabilities'
import { OmegaMembershipLevelConfig } from '@/services/groups/constants'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import GroupTypeTable from '@/components/Group/GroupTypeTable'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('omega-membership-groups', session)
        const [membershipGroups, expandedGroups, currentOrder] = await Promise.all([
            omegaMembershipGroupServerCapabilities.readMany({}),
            omegaMembershipGroupServerCapabilities.groupType.readExpanded({}),
            omegaOrderServerCapabilities.readCurrent({}),
        ])
        return { membershipGroups, expandedGroups, currentOrder }
    },
    metadata: () => ({ title: 'Medlemsgrupper' }),
    render: ({ data }) => {
        // Membership in these groups is only ever changed through the admission system, so every row
        // points there rather than at a page of its own.
        const rows = data.membershipGroups.flatMap(membershipGroup => {
            const expanded = data.expandedGroups.find(group => group.id === membershipGroup.groupId)
            return expanded ? [{
                key: membershipGroup.id,
                name: OmegaMembershipLevelConfig[membershipGroup.omegaMembershipLevel].name,
                order: expanded.order,
                members: expanded.members,
                href: appHref('/admin/admission'),
            }] : []
        })

        return (
            <PageWrapper>
                <p className="text-base-content/80 max-w-[70ch] mb-4">
                    Hvilken medlemsgruppe en bruker tilhører styres kun gjennom opptakssystemet. Gruppene
                    følger ordenen til Omega automatisk, og kan verken opprettes eller slettes.
                </p>
                <GroupTypeTable rows={rows} currentOrder={data.currentOrder.order} nameHeading="Medlemsgruppe" />
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
