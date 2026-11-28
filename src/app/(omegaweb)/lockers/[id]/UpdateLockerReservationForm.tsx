import {
    UpdateLockerReservationField,
    UpdateLockerReservationShow,
    UpdateLockerReservationSubmitter,
} from './lockerReservationSubmitters'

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
    // A group the user has left is not offered, so the form starts at the user's own, as a select whose value is gone does.
    const groupId = groupOptions.some(option => option.value === reservation.groupId) ? reservation.groupId : null

    return (
        <UpdateLockerReservationSubmitter
            params={{ id: reservation.id }}
            authorizerData={{ userId: reservation.userId, groupId: null }}
            defaultValues={{
                groupId,
                indefiniteDate: reservation.endDate === null,
                endDate: reservation.endDate ?? undefined,
            }}
            refreshOnSuccess
            title="Endre reservasjonen"
            submitText="Oppdater"
        >
            <UpdateLockerReservationField
                kind="select"
                name="groupId"
                label="Reserver for"
                options={[{ value: null, label: 'Meg selv' }, ...groupOptions]}
            />
            <UpdateLockerReservationField kind="boolean" name="indefiniteDate" label="Reserver på ubestemt tid" />
            <UpdateLockerReservationShow field="indefiniteDate" is={false}>
                <UpdateLockerReservationField kind="date" name="endDate" label="Reserver fram til" />
            </UpdateLockerReservationShow>
        </UpdateLockerReservationSubmitter>
    )
}
