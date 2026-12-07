'use client'
import { UpdateLockerSubmitter } from '@/app/(omegaweb)/lockers/LockerSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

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
        <Form.Form
            submitter={Form.bind(UpdateLockerSubmitter, { params: { id: lockerId } })}
            props={{ locations }}
            defaultValues={current}
            title="Flytt skapet"
            submitText="Flytt"
            refreshOnSuccess
        />
    )
}
