'use client'
import { CreateLockerSubmitter } from '@/app/(omegaweb)/lockers/LockerSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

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
        <Form.Form
            submitter={CreateLockerSubmitter}
            props={{ locations }}
            title="Nytt skap"
            submitText="Opprett"
            refreshOnSuccess
            closePopUpOnSuccess="create_locker"
        />
    )
}
