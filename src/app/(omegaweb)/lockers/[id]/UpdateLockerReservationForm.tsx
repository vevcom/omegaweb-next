import { UpdateLockerReservationSubmitter } from './LockerReservationSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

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
            submitter={Form.bind(UpdateLockerReservationSubmitter, {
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
            title="Endre reservasjonen"
            submitText="Oppdater"
        />
    )
}
