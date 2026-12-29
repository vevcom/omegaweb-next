import { UpdateLockerReservationSubmitter } from './LockerReservationSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

type PropTypes = {
    reservation: {
        id: number,
        userId: number,
        groupId: number | null,
        endDate: Date | null,
    },
    groupOptions: {
        value: number,
        label: string
    }[]
}

export default function UpdateLockerReservationForm({ reservation, groupOptions }: PropTypes) {
    return (
        <Form.Form
            submitter={Submitter.bind(UpdateLockerReservationSubmitter, {
                params: { id: reservation.id },
                authorizerData: { userId: reservation.userId, groupId: null },
            })}
            props={{ groupOptions }}
            defaultValues={{
                groupId: reservation.groupId,
                indefiniteDate: reservation.endDate === null,
                endDate: reservation.endDate ?? undefined,
            }}
            refreshOnSuccess
            title={texts.changeReservation}
            submitText={texts.update}
        />
    )
}
