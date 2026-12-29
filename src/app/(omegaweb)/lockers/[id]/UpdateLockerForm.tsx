'use client'
import { texts } from './texts'
import { UpdateLockerSubmitter } from '@/app/(omegaweb)/lockers/LockerSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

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
            submitter={Submitter.bind(UpdateLockerSubmitter, { params: { id: lockerId } })}
            props={{ locations }}
            defaultValues={current}
            title={texts.moveLocker}
            submitText={texts.move}
            refreshOnSuccess
        />
    )
}
