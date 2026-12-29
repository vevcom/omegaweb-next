import CreateLockerForm from './CreateLockerForm'
import CreateLockerLocationForm from './CreateLockerLocationForm'
import LockerLocationSettings from './LockerLocationSettings'
import { texts } from './texts'
import { CreateLockerLocationSubmitter } from './LockerLocationSubmitters'
import { Form } from '@/components/Form/Form'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import SimpleTable from '@/components/Table/SimpleTable'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { lockerLocationServerCapabilities } from '@/capabilities/lockers/locations/serverCapabilities'
import { texts as lockerTexts } from '@/app/(omegaweb)/lockers/texts'
import { CreateLockerSubmitter } from '@/app/(omegaweb)/lockers/LockerSubmitters'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('lockers', session)
        return lockerLocationServerCapabilities.readAll({})
    },
    metadata: () => ({ title: texts.manageLockers }),
    render: ({ data: locations, pickText }) => {
        const sortedLocations = [...locations].sort(
            (one, two) => one.building.localeCompare(two.building, 'nb') || one.floor - two.floor
        )

        return (
            <PageWrapper headerItem={
                <div className="flex justify-end items-center gap-2 w-full">
                    <Form.Allowed submitter={CreateLockerLocationSubmitter}>
                        <AddHeaderItemPopUp popUpKey="create_locker_location" label={texts.newLocation}>
                            <CreateLockerLocationForm />
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                    <Form.Allowed submitter={CreateLockerSubmitter}>
                        <AddHeaderItemPopUp popUpKey="create_locker" label={texts.newLocker}>
                            <CreateLockerForm locations={sortedLocations} />
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                </div>
            }>
                <h2>{pickText(texts.lockerLocations)}</h2>
                <SimpleTable
                    header={[lockerTexts.building, lockerTexts.floor, lockerTexts.lockers, '']}
                    body={sortedLocations.map(location => [
                        location.building,
                        pickText(lockerTexts.floorNumber(location.floor)),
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
