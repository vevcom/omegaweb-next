'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { displaySlot } from '@/services/events/slots/display'
import type { SlotOnBoard } from '@/services/events/slots/types'

// The label holds the name of the registrant, which is cut off where it has no room and not laid over the select.
const selectWithNameClassName = `
    shrink-0
    [&_label]:right-4 [&_label]:truncate
    [&_select]:pr-8
`

export const MoveRegistrationSubmitter = Submitter.fromCapability({ capability: eventRegistrationCapabilities.move })

export const MoveToQuotaSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.moveToQuota },
    ({ Field }) => ({ choices, registrantName }: { choices: { id: number, name: string }[], registrantName: string }) => <>
        <div className={`
            w-32
            ${selectWithNameClassName}
        `}>
            <Field
                kind="select"
                name="quotaId"
                label={`Ny kvote for ${registrantName}`}
                options={choices.map(quota => ({ value: quota.id, label: quota.name }))}
            />
        </div>
        <Form.SubmitButton.Styled className="relative w-auto!">
            Flytt<span className="sr-only"> {registrantName} til kvoten</span>
        </Form.SubmitButton.Styled>
    </>,
)

export const MoveToSlotSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.moveToSlotAsAdmin },
    ({ Field }) => ({ free, registrantName }: { free: SlotOnBoard[], registrantName: string }) => <>
        {/* Wide enough for a slot in full. */}
        <div className={`
            w-52
            ${selectWithNameClassName}
        `}>
            <Field
                kind="select"
                name="slotId"
                label={`Ledig tidsluke for ${registrantName}`}
                options={free.map(slot => ({ value: slot.id, label: displaySlot(slot) }))}
                errorRoom={false}
            />
        </div>
        <Form.SubmitButton.Styled className="relative w-auto!">
            Flytt<span className="sr-only"> {registrantName} til tidsluken</span>
        </Form.SubmitButton.Styled>
    </>,
)

export const SetManuallyPaidSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.setManuallyPaid },
    ({ Field }) => <Field kind="hidden" name="manuallyPaid" label="Betalt" />,
)

export const DestroyRegistrationAsAdminSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.destroyAsAdmin },
    () => ({ registrantName }: { registrantName: string }) => <>
        <Form.SubmitButton.Icon.Delete
            label={`Slett påmeldingen til ${registrantName}`}
            confirmation={`Er du sikker på at du vil slette påmeldingen til ${registrantName}?`}
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)

export const SetAttendanceSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.setAttendance },
    ({ Field }) => <Field kind="hidden" name="attended" label="Møtt" />,
)
