'use client'
import { Form } from '@/components/Form/Declared/Form'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import type { Confirmation } from '@/components/UI/SubmitButton'

export const RegisterSubmitter = Form.Submitter(
    { capability: eventRegistrationCapabilities.create },
    () => ({ label, confirmation }: RegistrationButton) => (
        <Form.SubmitButton className="w-full! m-0!" confirmation={confirmation}>{label}</Form.SubmitButton>
    ),
)

export const UnregisterSubmitter = Form.Submitter(
    { capability: eventRegistrationCapabilities.destroy },
    () => ({ label, confirmation }: RegistrationButton) => (
        <Form.SubmitButton className="w-full! m-0!" color="error" confirmation={confirmation}>{label}</Form.SubmitButton>
    ),
)

export const RegisterAsAdminSubmitter = Form.Submitter(
    { capability: eventRegistrationCapabilities.createAsAdmin },
    ({ Field }) => <>
        <Field kind="hidden" name="userId" label="Bruker" />
        <Field kind="hidden" name="variantId" label="Variant" />
        <Form.SubmitButton className="w-full! m-0!" color="neutral">Meld meg på som administrator</Form.SubmitButton>
    </>,
)

export const UnregisterAsAdminSubmitter = Form.Submitter(
    { capability: eventRegistrationCapabilities.destroyAsAdmin },
    () => <Form.SubmitButton
        className="w-full! m-0!"
        color="neutral"
        confirmation={{ confirm: true, text: 'Er du sikker på at du vil melde deg av?' }}
    >
        Meld meg av som administrator
    </Form.SubmitButton>,
)

export const UpdateRegistrationNotesSubmitter = Form.Submitter(
    { capability: eventRegistrationCapabilities.updateNotes },
    ({ Field }) => <Field kind="string" name="note" label="Notat" />,
)

type RegistrationButton = { label: string, confirmation?: Confirmation }
