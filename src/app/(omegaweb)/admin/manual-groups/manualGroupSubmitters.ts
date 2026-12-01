'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const { Submitter: CreateManualGroupSubmitter, Field: CreateManualGroupField } = Form.Submitter({
    capability: manualGroupCapabilities.create,
})

export const { Submitter: UpdateManualGroupSubmitter, Field: UpdateManualGroupField } = Form.Submitter({
    capability: manualGroupCapabilities.update,
})

export const { Submitter: DestroyManualGroupSubmitter } = Form.Submitter({ capability: manualGroupCapabilities.destroy })
