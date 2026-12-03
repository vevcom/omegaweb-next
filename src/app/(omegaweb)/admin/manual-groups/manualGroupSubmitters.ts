'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: CreateManualGroupSubmitter,
    Field: CreateManualGroupField,
    Allowed: CreateManualGroupAllowed,
} = Form.Submitter({
    capability: manualGroupCapabilities.create,
})

export const {
    Submitter: UpdateManualGroupSubmitter,
    Field: UpdateManualGroupField,
    Allowed: UpdateManualGroupAllowed,
} = Form.Submitter({
    capability: manualGroupCapabilities.update,
})

export const {
    Submitter: DestroyManualGroupSubmitter,
    Allowed: DestroyManualGroupAllowed,
} = Form.Submitter({
    capability: manualGroupCapabilities.destroy,
})
