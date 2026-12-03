import CreateLockerForm from './CreateLockerForm'
import CreateLockerLocationForm from './CreateLockerLocationForm'
import LockerLocationSettings from './LockerLocationSettings'
import { CreateLockerLocationAllowed } from './lockerLocationSubmitters'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import SimpleTable from '@/components/Table/SimpleTable'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { lockerLocationOperations } from '@/services/lockers/locations/operations'
import { CreateLockerAllowed } from '@/app/(omegaweb)/lockers/lockerSubmitters'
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
                    <CreateLockerLocationAllowed>
                        <AddHeaderItemPopUp popUpKey="create_locker_location" label="Ny lokasjon">
                            <CreateLockerLocationForm />
                        </AddHeaderItemPopUp>
                    </CreateLockerLocationAllowed>
                    <CreateLockerAllowed>
                        <AddHeaderItemPopUp popUpKey="create_locker" label="Nytt skap">
                            <CreateLockerForm locations={sortedLocations} />
                        </AddHeaderItemPopUp>
                    </CreateLockerAllowed>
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
