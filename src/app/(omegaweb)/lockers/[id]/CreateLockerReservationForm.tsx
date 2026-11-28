import {
    CreateLockerReservationField,
    CreateLockerReservationShow,
    CreateLockerReservationSubmitter,
} from './lockerReservationSubmitters'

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
        <CreateLockerReservationSubmitter
            params={{ lockerId, userId }}
            authorizerData={{ userId, groupId: null }}
            defaultValues={{ groupId: null, indefiniteDate: false }}
            refreshOnSuccess
            title="Reserver skapet"
            submitText="Reserver"
        >
            <CreateLockerReservationField
                kind="select"
                name="groupId"
                label="Reserver for"
                options={[{ value: null, label: 'Meg selv' }, ...groupOptions]}
            />
            <CreateLockerReservationField kind="boolean" name="indefiniteDate" label="Reserver på ubestemt tid" />
            <CreateLockerReservationShow field="indefiniteDate" is={false}>
                <CreateLockerReservationField kind="date" name="endDate" label="Reserver fram til" />
            </CreateLockerReservationShow>
        </CreateLockerReservationSubmitter>
    )
}
