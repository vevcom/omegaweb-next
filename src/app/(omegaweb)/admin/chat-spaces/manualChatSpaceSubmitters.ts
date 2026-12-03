'use client'
import { Form } from '@/components/Form/Declared/Form'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'

export const {
    Submitter: CreateManualChatSpaceSubmitter,
    Field: CreateManualChatSpaceField,
    Allowed: CreateManualChatSpaceAllowed,
} = Form.Submitter({
    capability: manualChatSpaceCapabilities.create,
})
