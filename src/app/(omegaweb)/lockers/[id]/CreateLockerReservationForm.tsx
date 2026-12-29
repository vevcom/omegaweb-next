import { CreateLockerReservationSubmitter } from './LockerReservationSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

type PropTypes = {
    lockerId: number
    userId: number
    groupOptions: {
        value: number,
        label: string
    }[]
}

export default function CreateLockerReservationForm({ lockerId, userId, groupOptions }: PropTypes) {
    return (
        <Form.Form
            submitter={Submitter.bind(CreateLockerReservationSubmitter, {
                params: { lockerId, userId },
                authorizerData: { userId, groupId: null },
            })}
            props={{ groupOptions }}
            defaultValues={{ groupId: null, indefiniteDate: false }}
            refreshOnSuccess
            title={texts.reserveLocker}
            submitText={texts.reserve}
        />
    )
}
