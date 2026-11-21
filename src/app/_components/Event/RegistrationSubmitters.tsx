'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'

export const RegisterSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.create },
    ({ Step }) => ({ onAttempt, onRegistered }: AttemptProps) => <Step beforeSave={onAttempt} afterSave={onRegistered} />,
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
