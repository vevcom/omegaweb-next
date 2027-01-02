'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const RegisterSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.create },
    ({ Step }) => ({ onAttempt, onRegistered }: AttemptProps) => <Step beforeSave={onAttempt} afterSave={onRegistered} />,
)

/** The user's own number, saved on their profile, for an event that requires one of those who register. */
export const GivePhoneNumberSubmitter = Submitter.fromCapability(
    { capability: userCapabilities.updateProfile },
    ({ Field, Step }) => <>
        {/* The profile takes an empty number, as one taken away. */}
        <Step beforeSave={({ mobile }) => (mobile ? undefined : 'Skriv inn mobilnummeret ditt.')} />
        <Form.Text>
            Arrangørene krever mobilnummeret til dem som melder seg på. Det lagres på profilen din.
        </Form.Text>
        <Field kind="string" name="mobile" label="Mobilnummer" />
    </>,
)

export const UnregisterSubmitter = Submitter.fromCapability({ capability: eventRegistrationCapabilities.destroy })

export const RegisterAsAdminSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.createAsAdmin },
    ({ Field, Step }) => ({ onAttempt, onRegistered }: AttemptProps) => <>
        <Step beforeSave={onAttempt} afterSave={onRegistered} />
        <Field kind="hidden" name="userId" label="Bruker" />
        <Field kind="hidden" name="variantId" label="Variant" />
        <Field kind="hidden" name="slotId" label="Tidsluke" />
    </>,
)

export const SwitchSlotSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.moveToSlot },
    ({ Field, Step }) => ({ onAttempt, onSwitched }: Pick<AttemptProps, 'onAttempt'> & {
        onSwitched: (slotId: number) => void,
    }) => <>
        <Step beforeSave={onAttempt} afterSave={(_, { slotId }) => onSwitched(slotId)} />
        <Field kind="hidden" name="slotId" label="Tidsluke" />
    </>,
)

export const UnregisterAsAdminSubmitter = Submitter.fromCapability({
    capability: eventRegistrationCapabilities.destroyAsAdmin,
})

export const UpdateRegistrationNotesSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.updateNotes },
    ({ Field }) => <Field kind="string" name="note" label="Notat" />,
)

type AttemptProps = {
    /** Called as the registration or the switch is sent, whether or not it is then refused. */
    onAttempt: () => void,
    onRegistered: () => void,
}
