import ManualGroupForm from './ManualGroupForm'
import DestroyManualGroup from './DestroyManualGroup'
import { CreateManualGroupSubmitter, DestroyManualGroupSubmitter, UpdateManualGroupSubmitter } from './ManualGroupSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { manualGroupServerCapabilities } from '@/capabilities/groups/manualGroups/serverCapabilities'
import { omegaOrderServerCapabilities } from '@/capabilities/omegaOrder/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import PopUp from '@/components/PopUp/PopUp'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPencil } from '@fortawesome/free-solid-svg-icons'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('manual-groups', session)
        const [manualGroups, expandedGroups, currentOrder] = await Promise.all([
            manualGroupServerCapabilities.readMany({}),
            manualGroupServerCapabilities.groupType.readExpanded({}),
            omegaOrderServerCapabilities.readCurrent({}),
        ])
        return { manualGroups, expandedGroups, currentOrder }
    },
    metadata: () => ({ title: 'Andre grupper' }),
    render: ({ data }) => {
        const membersOfGroup = (groupId: number) =>
            data.expandedGroups.find(group => group.id === groupId)?.members ?? 0
        const orderOfGroup = (groupId: number) =>
            data.expandedGroups.find(group => group.id === groupId)?.order ?? data.currentOrder.order

        // The columns are for one who may change the groups that still run.
        const updateRunning = Submitter.bind(UpdateManualGroupSubmitter, { authorizerData: { pensioned: false } })
        const destroyRunning = Submitter.bind(DestroyManualGroupSubmitter, { authorizerData: { pensioned: false } })

        return (
            <PageWrapper
                headerItem={
                    <Form.Allowed submitter={CreateManualGroupSubmitter}>
                        <AddHeaderItemPopUp popUpKey="create manual group">
                            <ManualGroupForm />
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                }
            >
                <p className="text-base-content/80 max-w-[70ch]">
                    Øvrige grupper som ikke passer inn i de andre gruppetypene. De migreres én og én: når
                    Omega inkrementeres blir de stående i forrige orden til noen velger hvilke medlemmer
                    som skal videre.
                </p>
                <table className="ohma-table">
                    <thead>
                        <tr>
                            <Form.Allowed submitter={updateRunning}>
                                <th>Rediger</th>
                            </Form.Allowed>
                            <th>Navn</th>
                            <th>Kortnavn</th>
                            <th>Orden</th>
                            <th>Aktive medlemmer</th>
                            <th>Status</th>
                            <Form.Allowed submitter={destroyRunning}>
                                <th></th>
                            </Form.Allowed>
                        </tr>
                    </thead>
                    <tbody>
                        {/* Pensioned groups are done with - they belong under the ones still running. */}
                        {[...data.manualGroups]
                            .sort((one, two) => Number(one.group.pensioned) - Number(two.group.pensioned))
                            .map(manualGroup => (
                                <tr key={manualGroup.id}>
                                    <Form.Allowed submitter={updateRunning}>
                                        <td className="text-center">
                                            <Form.Allowed
                                                submitter={Submitter.bind(UpdateManualGroupSubmitter, {
                                                    authorizerData: { pensioned: manualGroup.group.pensioned },
                                                })}
                                            >
                                                <PopUp
                                                    showButtonContent={<>
                                                        <FontAwesomeIcon icon={faPencil} />
                                                        <span className="sr-only">Rediger {manualGroup.name}</span>
                                                    </>}
                                                    showButtonClass="
                                                        relative w-[30px] h-[30px] border-none bg-transparent
                                                    "
                                                    popUpKey={`update manual group ${manualGroup.id}`}
                                                >
                                                    <ManualGroupForm manualGroup={manualGroup} />
                                                </PopUp>
                                            </Form.Allowed>
                                        </td>
                                    </Form.Allowed>
                                    <th>
                                        <SiteLink href={appHref(`/admin/manual-groups/${manualGroup.id}`)}>
                                            {manualGroup.name}
                                        </SiteLink>
                                    </th>
                                    <td>{manualGroup.shortName}</td>
                                    <td>{orderOfGroup(manualGroup.groupId)}</td>
                                    <td>{membersOfGroup(manualGroup.groupId)}</td>
                                    <td>{manualGroup.group.pensioned ? 'Pensjonert' : 'Aktiv'}</td>
                                    <Form.Allowed submitter={destroyRunning}>
                                        <td className="flex gap-2 items-center">
                                            <DestroyManualGroup
                                                id={manualGroup.id}
                                                name={manualGroup.name}
                                                pensioned={manualGroup.group.pensioned}
                                            />
                                        </td>
                                    </Form.Allowed>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
