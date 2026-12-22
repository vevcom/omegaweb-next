'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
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

export const DestroyManualGroupSubmitter = Submitter.fromCapability({ capability: manualGroupCapabilities.destroy })
