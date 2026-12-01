'use client'
import LockerLocationFields from '@/app/(omegaweb)/lockers/LockerLocationFields'
import {
    CreateLockerField,
    CreateLockerShow,
    CreateLockerSubmitter,
} from '@/app/(omegaweb)/lockers/lockerSubmitters'

type PropTypes = {
    locations: {
        building: string,
        floor: number
    }[]
}

export default function CreateLockerForm({ locations }: PropTypes) {
    if (locations.length === 0) {
        return <p>Opprett en skaplokasjon før du oppretter skap.</p>
    }

    return (
        <CreateLockerSubmitter
            title="Nytt skap"
            submitText="Opprett"
            refreshOnSuccess
            closePopUpOnSuccess="create_locker"
        >
            <LockerLocationFields Field={CreateLockerField} Show={CreateLockerShow} locations={locations} />
            <CreateLockerField kind="number" name="id" label="Skapnummer" min={0} />
        </CreateLockerSubmitter>
    )
}
