'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'

export const RegisterSubmitter = Submitter.fromCapability({ capability: eventRegistrationCapabilities.create })

export const UnregisterSubmitter = Submitter.fromCapability({ capability: eventRegistrationCapabilities.destroy })

export const RegisterAsAdminSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.createAsAdmin },
    ({ Field }) => <>
        <Field kind="hidden" name="userId" label="Bruker" />
        <Field kind="hidden" name="variantId" label="Variant" />
    </>,
)

export const UnregisterAsAdminSubmitter = Submitter.fromCapability({
    capability: eventRegistrationCapabilities.destroyAsAdmin,
})

export const UpdateRegistrationNotesSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.updateNotes },
    ({ Field }) => <Field kind="string" name="note" label="Notat" />,
)
