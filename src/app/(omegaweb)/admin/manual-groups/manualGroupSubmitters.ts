'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const [CreateManualGroupSubmitter, CreateManualGroupField] = Form.Submitter({
    capability: manualGroupCapabilities.create,
})

export const [UpdateManualGroupSubmitter, UpdateManualGroupField] = Form.Submitter({
    capability: manualGroupCapabilities.update,
})

export const [DestroyManualGroupSubmitter] = Form.Submitter({ capability: manualGroupCapabilities.destroy })
