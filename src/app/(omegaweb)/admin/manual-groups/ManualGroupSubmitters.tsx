'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

export const CreateManualGroupSubmitter = Submitter.fromCapability({
    capability: manualGroupCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="shortName" label="Kortnavn" />
</>)

export const UpdateManualGroupSubmitter = Submitter.fromCapability({
    capability: manualGroupCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="shortName" label="Kortnavn" />
</>)

export const DestroyManualGroupSubmitter = Submitter.fromCapability(
    { capability: manualGroupCapabilities.destroy },
    () => ({ name }: { name: string }) => <>
        <Form.SubmitButton.Icon.Delete
            label={`Slett gruppen ${name}`}
            confirmation={`Er du sikker på at du vil slette gruppen ${name}? Alle medlemskap forsvinner med den.`}
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)
