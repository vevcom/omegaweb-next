'use client'
import { texts } from './texts'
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
            label={texts.reserveFor}
            options={[{ value: null, label: texts.myself }, ...groupOptions]}
        />
        <Field kind="boolean" name="indefiniteDate" label={texts.reserveIndefinitely} />
        <Show field="indefiniteDate" is={false}>
            <Field kind="date" name="endDate" label={texts.reserveUntil} />
        </Show>
    </>,
)

export const UpdateLockerReservationSubmitter = Submitter.fromCapability(
    { capability: lockerReservationCapabilities.update },
    ({ Field, Show }) => ({ groupOptions }: GroupOptions) => <>
        <Field
            kind="select"
            name="groupId"
            label={texts.reserveFor}
            options={[{ value: null, label: texts.myself }, ...groupOptions]}
        />
        <Field kind="boolean" name="indefiniteDate" label={texts.reserveIndefinitely} />
        <Show field="indefiniteDate" is={false}>
            <Field kind="date" name="endDate" label={texts.reserveUntil} />
        </Show>
    </>,
)

export const DeactivateLockerReservationSubmitter = Submitter.fromCapability({
    capability: lockerReservationCapabilities.deactivate,
})
