'use client'
import { Form } from '@/components/Form/Declared/Form'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowDown, faArrowUp } from '@fortawesome/free-solid-svg-icons'

export const MoveRegistrationSubmitter = Form.Submitter(
    { capability: eventRegistrationCapabilities.move },
    () => ({ direction }: { direction: 'UP' | 'DOWN' }) => <Form.SubmitButton className="w-auto!">
        <FontAwesomeIcon icon={direction === 'UP' ? faArrowUp : faArrowDown} />
    </Form.SubmitButton>,
)

export const MoveToQuotaSubmitter = Form.Submitter(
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

export const SetManuallyPaidSubmitter = Form.Submitter(
    { capability: eventRegistrationCapabilities.setManuallyPaid },
    ({ Field }) => ({ paid }: { paid: boolean }) => <>
        <Field kind="hidden" name="manuallyPaid" label="Betalt" />
        <Form.SubmitButton className="w-auto!" color={paid ? 'error' : 'success'}>
            {paid ? 'Fjern betalt' : 'Marker betalt'}
        </Form.SubmitButton>
    </>,
)

export const DestroyRegistrationAsAdminSubmitter = Form.Submitter({
    capability: eventRegistrationCapabilities.destroyAsAdmin,
})

export const SetAttendanceSubmitter = Form.Submitter(
    { capability: eventRegistrationCapabilities.setAttendance },
    ({ Field }) => <Field kind="hidden" name="attended" label="Møtt" />,
)
