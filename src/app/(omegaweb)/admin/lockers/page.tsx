import CreateLockerForm from './CreateLockerForm'
import CreateLockerLocationForm from './CreateLockerLocationForm'
import LockerLocationSettings from './LockerLocationSettings'
import { CreateLockerLocationSubmitter } from './LockerLocationSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import SimpleTable from '@/components/Table/SimpleTable'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { lockerLocationOperations } from '@/services/lockers/locations/operations'
import { CreateLockerSubmitter } from '@/app/(omegaweb)/lockers/LockerSubmitters'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('lockers', session)
        return lockerLocationOperations.readAll({})
    },
    metadata: () => ({ title: 'Administrer skap' }),
    render: ({ data: locations }) => {
        const sortedLocations = [...locations].sort(
            (one, two) => one.building.localeCompare(two.building, 'nb') || one.floor - two.floor
        )

        return (
            <PageWrapper headerItem={
                <div className="flex justify-end items-center gap-2 w-full">
                    <Form.Allowed submitter={CreateLockerLocationSubmitter}>
                        <AddHeaderItemPopUp popUpKey="create_locker_location" label="Ny lokasjon">
                            <CreateLockerLocationForm />
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                    <Form.Allowed submitter={CreateLockerSubmitter}>
                        <AddHeaderItemPopUp popUpKey="create_locker" label="Nytt skap">
                            <CreateLockerForm locations={sortedLocations} />
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                </div>
            }>
                <h2>Skaplokasjoner</h2>
                <SimpleTable
                    header={['Bygning', 'Etasje', 'Skap', '']}
                    body={sortedLocations.map(location => [
                        location.building,
                        `${location.floor}.`,
                        location._count.lockers,
                        <LockerLocationSettings key={location.id} location={location} />,
                    ])}
                />
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
