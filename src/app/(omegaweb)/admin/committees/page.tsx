import CreateCommitteeForm from './CreateCommitteeForm'
import CommitteeOrder from './CommitteeOrder'
import { CreateCommitteeAllowed } from './createCommitteeSubmitters'
import { ReorderCommitteesAllowed } from './committeeOrderSubmitters'
import { committeeOperations } from '@/services/groups/committees/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { licenseOperations } from '@/services/licenses/operations'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import GroupTypeTable from '@/components/Group/GroupTypeTable'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('committees', session)
        const [committees, expandedGroups, currentOrder, licenses] = await Promise.all([
            committeeOperations.readAll({}),
            committeeOperations.readExpanded({}),
            omegaOrderOperations.readCurrent({}),
            licenseOperations.readAll({}),
        ])
        return { committees, expandedGroups, currentOrder, licenses }
    },
    metadata: () => ({ title: 'Komitéer' }),
    render: ({ data }) => {
        const rows = data.committees.flatMap(committee => {
            const expanded = data.expandedGroups.find(group => group.id === committee.groupId)
            return expanded ? [{
                key: committee.id,
                name: committee.name,
                order: expanded.order,
                members: expanded.members,
                pensioned: committee.group.pensioned,
                href: appHref(`/committees/${committee.shortName}/admin`),
            }] : []
        })

        return (
            <PageWrapper
                headerItem={
                    <CreateCommitteeAllowed>
                        <AddHeaderItemPopUp popUpKey="create committee">
                            <CreateCommitteeForm licenses={data.licenses} />
                        </AddHeaderItemPopUp>
                    </CreateCommitteeAllowed>
                }
            >
                <GroupTypeTable rows={rows} currentOrder={data.currentOrder.order} emptyText="Ingen komitéer" />
                <ReorderCommitteesAllowed>
                    <section className="mt-8">
                        <h2>Rekkefølge</h2>
                        <p className="text-base-content/80">
                            Rekkefølgen komitéene vises i på komitésiden. Dra for å flytte.
                        </p>
                        <CommitteeOrder committees={data.committees
                            .filter(committee => !committee.group.pensioned)
                            .map(committee => ({ id: committee.id, name: committee.name }))}
                        />
                    </section>
                </ReorderCommitteesAllowed>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
