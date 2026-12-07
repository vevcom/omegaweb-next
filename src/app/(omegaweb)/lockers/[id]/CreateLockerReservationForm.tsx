import { CreateLockerReservationSubmitter } from './LockerReservationSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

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
            submitter={Form.bind(CreateLockerReservationSubmitter, {
                params: { lockerId, userId },
                authorizerData: { userId, groupId: null },
            })}
            props={{ groupOptions }}
            defaultValues={{ groupId: null, indefiniteDate: false }}
            refreshOnSuccess
            title="Reserver skapet"
            submitText="Reserver"
        />
    )
}
