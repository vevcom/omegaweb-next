'use client'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { displaySlot } from '@/services/events/slots/display'
import type { SlotOnBoard } from '@/services/events/slots/types'

export const MoveRegistrationSubmitter = Submitter.fromCapability({ capability: eventRegistrationCapabilities.move })

export const MoveToQuotaSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.moveToQuota },
    ({ Field }) => ({ choices }: { choices: { id: number, name: string }[] }) => <>
        {/* The select showed its name as its label before it was declared. */}
        <Field
            kind="select"
            name="quotaId"
            label="quotaId"
            options={choices.map(quota => ({ value: quota.id, label: quota.name }))}
        />
        <Form.SubmitButton className="w-auto!">Flytt</Form.SubmitButton>
    </>,
)

export const MoveToSlotSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.moveToSlotAsAdmin },
    ({ Field }) => ({ free, registrantName }: { free: SlotOnBoard[], registrantName: string }) => <>
        {/* Wide enough for a slot in full, with the name of the registrant cut off and not laid over it. */}
        <div className="
            w-52 shrink-0
            [&_label]:right-4 [&_label]:truncate
            [&_select]:pr-8
        ">
            <Field
                kind="select"
                name="slotId"
                label={texts.freeSlotFor(registrantName)}
                options={free.map(slot => ({ value: slot.id, label: displaySlot(slot) }))}
                errorRoom={false}
            />
        </div>
        <Form.SubmitButton className="w-auto!">Flytt</Form.SubmitButton>
    </>,
)

export const SetManuallyPaidSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.setManuallyPaid },
    ({ Field }) => <Field kind="hidden" name="manuallyPaid" label="Betalt" />,
)

export const DestroyRegistrationAsAdminSubmitter = Submitter.fromCapability({
    capability: eventRegistrationCapabilities.destroyAsAdmin,
})

export const SetAttendanceSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.setAttendance },
    ({ Field }) => <Field kind="hidden" name="attended" label={texts.attended} />,
)
