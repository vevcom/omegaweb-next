'use client'
import LockerLocationFields from '@/app/(omegaweb)/lockers/LockerLocationFields'
import {
    UpdateLockerField,
    UpdateLockerShow,
    UpdateLockerSubmitter,
} from '@/app/(omegaweb)/lockers/lockerSubmitters'

type LockerLocation = {
    building: string,
    floor: number,
}

type PropTypes = {
    lockerId: number,
    current: LockerLocation,
    locations: LockerLocation[],
}

export default function UpdateLockerForm({ lockerId, current, locations }: PropTypes) {
    return (
        <UpdateLockerSubmitter
            params={{ id: lockerId }}
            defaultValues={current}
            title="Flytt skapet"
            submitText="Flytt"
            refreshOnSuccess
        >
            <LockerLocationFields Field={UpdateLockerField} Show={UpdateLockerShow} locations={locations} />
        </UpdateLockerSubmitter>
    )
}
