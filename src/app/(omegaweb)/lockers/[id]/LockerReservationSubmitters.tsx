'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { lockerReservationCapabilities } from '@/capabilities/lockers/reservations/capabilities'

type GroupOptions = {
    groupOptions: {
        value: number,
        label: string
    }[],
}

export const CreateLockerReservationSubmitter = Submitter.fromCapability(
    { capability: lockerReservationCapabilities.create },
    ({ Field, Show }) => ({ groupOptions }: GroupOptions) => <>
        <Field
            kind="select"
            name="groupId"
            label="Reserver for"
            options={[{ value: null, label: 'Meg selv' }, ...groupOptions]}
        />
        <Field kind="boolean" name="indefiniteDate" label="Reserver på ubestemt tid" />
        <Show field="indefiniteDate" is={false}>
            <Field kind="date" name="endDate" label="Reserver fram til" />
        </Show>
    </>,
)

export const UpdateLockerReservationSubmitter = Submitter.fromCapability(
    { capability: lockerReservationCapabilities.update },
    ({ Field, Show }) => ({ groupOptions }: GroupOptions) => <>
        <Field
            kind="select"
            name="groupId"
            label="Reserver for"
            options={[{ value: null, label: 'Meg selv' }, ...groupOptions]}
        />
        <Field kind="boolean" name="indefiniteDate" label="Reserver på ubestemt tid" />
        <Show field="indefiniteDate" is={false}>
            <Field kind="date" name="endDate" label="Reserver fram til" />
        </Show>
    </>,
)

export const DeactivateLockerReservationSubmitter = Submitter.fromCapability({
    capability: lockerReservationCapabilities.deactivate,
})
