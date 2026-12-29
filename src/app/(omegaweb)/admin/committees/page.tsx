import CreateCommitteeForm from './CreateCommitteeForm'
import CommitteeOrder from './CommitteeOrder'
import { CreateCommitteeSubmitter } from './CreateCommitteeSubmitters'
import { ReorderCommitteesSubmitter } from './CommitteeOrderSubmitters'
import { Form } from '@/components/Form/Form'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import { omegaOrderServerCapabilities } from '@/capabilities/omegaOrder/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import GroupTypeTable from '@/components/Group/GroupTypeTable'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.committees,
    operation: async ({ session }) => {
        await authorizeAdminPage('committees', session)
        const [committees, expandedGroups, currentOrder] = await Promise.all([
            committeeServerCapabilities.readAll({}),
            committeeServerCapabilities.groupType.readExpanded({}),
            omegaOrderServerCapabilities.readCurrent({}),
        ])
        return { committees, expandedGroups, currentOrder }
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
                href: committeeRoutes.committee(committee).admin.href,
            }] : []
        })

        return (
            <PageWrapper
                headerItem={
                    <Form.Allowed submitter={CreateCommitteeSubmitter}>
                        <AddHeaderItemPopUp popUpKey="create committee">
                            <CreateCommitteeForm />
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                }
            >
                <GroupTypeTable rows={rows} currentOrder={data.currentOrder.order} emptyText="Ingen komitéer" />
                <Form.Allowed submitter={ReorderCommitteesSubmitter}>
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
                </Form.Allowed>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
