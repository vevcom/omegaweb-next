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
        canCreateLocker: { capability: lockerCapabilities.create },
        canCreateLockerLocation: { capability: lockerLocationCapabilities.create },
        canUpdateLockerLocation: { capability: lockerLocationCapabilities.update },
        canDestroyLockerLocation: { capability: lockerLocationCapabilities.destroy },
    }),
    metadata: () => ({ title: 'Administrer skap' }),
    render: ({ data: locations, capabilities }) => {
        const sortedLocations = [...locations].sort(
            (one, two) => one.building.localeCompare(two.building, 'nb') || one.floor - two.floor
        )

        return (
            <PageWrapper headerItem={
                <div className="flex justify-end items-center gap-2 w-full">
                    {capabilities.canCreateLockerLocation.authorized && (
                        <AddHeaderItemPopUp popUpKey="create_locker_location" label="Ny lokasjon">
                            <CreateLockerLocationForm />
                        </AddHeaderItemPopUp>
                    )}
                    {capabilities.canCreateLocker.authorized && (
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
                            capabilities={{
                                canUpdate: capabilities.canUpdateLockerLocation,
                                canDestroy: capabilities.canDestroyLockerLocation,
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
