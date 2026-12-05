'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const CreateManualGroupSubmitter = Form.NewSubmitter({ capability: manualGroupCapabilities.create }, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="shortName" label="Kortnavn" />
</>)

export const UpdateManualGroupSubmitter = Form.NewSubmitter({ capability: manualGroupCapabilities.update }, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="shortName" label="Kortnavn" />
</>)

export const DestroyManualGroupSubmitter = Form.NewSubmitter({ capability: manualGroupCapabilities.destroy })
