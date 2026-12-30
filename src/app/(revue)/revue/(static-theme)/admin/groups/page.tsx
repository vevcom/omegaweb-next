import CreateRevueGroupForms from './CreateRevueGroupForms'
import { CreateRevueSubGroupSubmitter } from '@/app/(revue)/_components/RevueGroupSubmitters'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { revueAdminRoutes } from '@/app/(revue)/revue/(static-theme)/admin/routes'
import { revueAdminNavDef } from '@/app/(revue)/revue/(static-theme)/admin/revueAdminNavDef'
import { Form } from '@/components/Form/Form'
import GroupTypeTable from '@/components/Group/GroupTypeTable'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import HeaderRow from '@/components/HeaderItems/HeaderRow'
import SiteLink from '@/components/SiteLink/SiteLink'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import { revueSubGroupServerCapabilities } from '@/capabilities/groups/revueSubGroups/serverCapabilities'
import { omegaOrderServerCapabilities } from '@/capabilities/omegaOrder/serverCapabilities'
import { revueGroupServerCapabilities } from '@/capabilities/revue/groups/serverCapabilities'
import { serverPage, withFallback } from '@/app/ServerPage'

const createPopUpKey = 'CreateRevueGroup'

const { page, generateMetadata } = serverPage({
    route: revueAdminRoutes.groups,
    operation: async ({ session }) => {
        await revueAdminNavDef.authorize('groups', session)
        const [revueGroups, subGroups, currentOrder, committees] = await Promise.all([
            revueGroupServerCapabilities.readMany({}),
            revueSubGroupServerCapabilities.groupType.readExpanded({}),
            omegaOrderServerCapabilities.readCurrent({}),
            withFallback(committeeServerCapabilities.readAll({}), null, ['UNAUTHENTICATED', 'UNAUTHORIZED']),
        ])
        return { revueGroups, subGroups, currentOrder, committees }
    },
    metadata: () => ({ title: 'Grupper' }),
    render: ({ data: { revueGroups, subGroups, currentOrder, committees } }) => {
        const subGroupRows = revueGroups.flatMap(revueGroup => {
            const subGroup = subGroups.find(group => group.id === revueGroup.revueSubGroup?.group.id)
            return subGroup ? [{
                key: revueGroup.id,
                name: revueGroup.name,
                order: subGroup.order,
                members: subGroup.members,
                pensioned: subGroup.pensioned,
                href: revueAdminRoutes.groups.group(revueGroup),
            }] : []
        })
        const committeeKinds = revueGroups.filter(revueGroup => revueGroup.committee)

        return (
            <div className="flex flex-col gap-4">
                <h1 className="m-0">Grupper</h1>
                <HeaderRow createItem={
                    <Form.Allowed submitter={CreateRevueSubGroupSubmitter}>
                        <AddHeaderItemPopUp popUpKey={createPopUpKey}>
                            <CreateRevueGroupForms
                                committees={committees?.filter(committee => !revueGroups.some(
                                    revueGroup => revueGroup.committee?.group.id === committee.groupId
                                )) ?? null}
                                closePopUpOnSuccess={createPopUpKey}
                            />
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                } />
                <p className="m-0 text-base-content/80">
                    En revygruppe er en revyundergruppe eller en komité. En ny gruppe er ikke med i noen revy før den
                    legges inn fra revyens side under Revyer.
                </p>
                <h2 className="m-0 mt-4">Revyundergrupper</h2>
                <GroupTypeTable
                    rows={subGroupRows}
                    currentOrder={currentOrder.order}
                    emptyText="Ingen revyundergrupper"
                />
                <h2 className="m-0 mt-4">Komitéer</h2>
                {committeeKinds.length === 0
                    ? <p className="m-0 text-base-content/80">Ingen komité er revygruppe ennå.</p>
                    : <ul className="m-0 p-0 list-none border-b border-base-300">
                        {committeeKinds.map(revueGroup => revueGroup.committee && (
                            <li key={revueGroup.id} className="
                                flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 border-t
                                border-base-300
                            ">
                                <SiteLink to={revueAdminRoutes.groups.group(revueGroup)} className="font-semibold">
                                    {revueGroup.name}
                                </SiteLink>
                                <SiteLink to={committeeRoutes.committee(revueGroup.committee)} toMainDomainServingSite>
                                    {revueGroup.committee.name} på Omegaveven
                                </SiteLink>
                            </li>
                        ))}
                    </ul>}
            </div>
        )
    },
})

export default page
export { generateMetadata }
