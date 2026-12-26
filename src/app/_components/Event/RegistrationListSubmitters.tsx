'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'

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

export const SetManuallyPaidSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.setManuallyPaid },
    ({ Field }) => <Field kind="hidden" name="manuallyPaid" label="Betalt" />,
)

export const DestroyRegistrationAsAdminSubmitter = Submitter.fromCapability({
    capability: eventRegistrationCapabilities.destroyAsAdmin,
})

export const SetAttendanceSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.setAttendance },
    ({ Field }) => <Field kind="hidden" name="attended" label="Møtt" />,
)
