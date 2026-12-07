'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { Form } from '@/components/Form/Declared/BoundForm'

export const CreateManualGroupSubmitter = Form.Submitter({ capability: manualGroupCapabilities.create }, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="shortName" label="Kortnavn" />
</>)

export const UpdateManualGroupSubmitter = Form.Submitter({ capability: manualGroupCapabilities.update }, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="shortName" label="Kortnavn" />
</>)

export const DestroyManualGroupSubmitter = Form.Submitter({ capability: manualGroupCapabilities.destroy })
