'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowDown, faArrowUp } from '@fortawesome/free-solid-svg-icons'

export const MoveRegistrationSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.move },
    () => ({ direction }: { direction: 'UP' | 'DOWN' }) => <Form.SubmitButton className="w-auto!">
        <FontAwesomeIcon icon={direction === 'UP' ? faArrowUp : faArrowDown} />
    </Form.SubmitButton>,
)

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
    ({ Field }) => ({ paid }: { paid: boolean }) => <>
        <Field kind="hidden" name="manuallyPaid" label="Betalt" />
        <Form.SubmitButton className="w-auto!" color={paid ? 'error' : 'success'}>
            {paid ? 'Fjern betalt' : 'Marker betalt'}
        </Form.SubmitButton>
    </>,
)

export const DestroyRegistrationAsAdminSubmitter = Submitter.fromCapability({
    capability: eventRegistrationCapabilities.destroyAsAdmin,
})

export const SetAttendanceSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.setAttendance },
    ({ Field }) => <Field kind="hidden" name="attended" label="Møtt" />,
)
