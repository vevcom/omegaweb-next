'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { CreateLockerSubmitter } from '@/app/(omegaweb)/lockers/LockerSubmitters'
import { Form } from '@/components/Form/Form'

type PropTypes = {
    locations: {
        building: string,
        floor: number
    }[]
}

export default function CreateLockerForm({ locations }: PropTypes) {
    const pickText = usePickText()
    if (locations.length === 0) {
        return <p>{pickText(texts.locationNeededFirst)}</p>
    }

    return (
        <Form.Form
            submitter={CreateLockerSubmitter}
            props={{ locations }}
            title={texts.newLocker}
            submitText={texts.create}
            refreshOnSuccess
            closePopUpOnSuccess="create_locker"
        />
    )
}
