import CreateLockerForm from './CreateLockerForm'
import CreateLockerLocationForm from './CreateLockerLocationForm'
import LockerLocationSettings from './LockerLocationSettings'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import SimpleTable from '@/components/Table/SimpleTable'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { lockerLocationOperations } from '@/services/lockers/locations/operations'
import { lockerCapabilities } from '@/capabilities/lockers/capabilities'
import { lockerLocationCapabilities } from '@/capabilities/lockers/locations/capabilities'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('lockers', session)
        return lockerLocationOperations.readAll({})
    },
    capabilities: () => ({
        createLocker: { capability: lockerCapabilities.create },
        createLockerLocation: { capability: lockerLocationCapabilities.create },
        updateLockerLocation: { capability: lockerLocationCapabilities.update },
        destroyLockerLocation: { capability: lockerLocationCapabilities.destroy },
    }),
    metadata: () => ({ title: 'Administrer skap' }),
    render: ({ data: locations, allowed }) => {
        const sortedLocations = [...locations].sort(
            (one, two) => one.building.localeCompare(two.building, 'nb') || one.floor - two.floor
        )

        return (
            <PageWrapper headerItem={
                <div className="flex justify-end items-center gap-2 w-full">
                    {allowed.createLockerLocation.authorized && (
                        <AddHeaderItemPopUp popUpKey="create_locker_location" label="Ny lokasjon">
                            <CreateLockerLocationForm />
                        </AddHeaderItemPopUp>
                    )}
                    {allowed.createLocker.authorized && (
                        <AddHeaderItemPopUp popUpKey="create_locker" label="Nytt skap">
                            <CreateLockerForm locations={sortedLocations} />
                        </AddHeaderItemPopUp>
                    )}
                </div>
            }>
                <h2>Skaplokasjoner</h2>
                <SimpleTable
                    header={['Bygning', 'Etasje', 'Skap', '']}
                    body={sortedLocations.map(location => [
                        location.building,
                        `${location.floor}.`,
                        location._count.lockers,
                        <LockerLocationSettings
                            key={location.id}
                            location={location}
                            allowed={{
                                update: allowed.updateLockerLocation,
                                destroy: allowed.destroyLockerLocation,
                            }}
                        />,
                    ])}
                />
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
