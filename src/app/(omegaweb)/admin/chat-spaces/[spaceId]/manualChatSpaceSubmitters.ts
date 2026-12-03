'use client'
import { Form } from '@/components/Form/Declared/Form'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: AddManualChatSpaceAdminsSubmitter,
    Field: AddManualChatSpaceAdminsField,
    Values: AddManualChatSpaceAdminsValues,
    Allowed: AddManualChatSpaceAdminsAllowed,
} = Form.Submitter({
    capability: manualChatSpaceCapabilities.addAdmins,
})

export const { Submitter: RemoveManualChatSpaceAdminsSubmitter, Field: RemoveManualChatSpaceAdminsField } = Form.Submitter({
    capability: manualChatSpaceCapabilities.removeAdmins,
})

export const { Submitter: DestroyManualChatSpaceSubmitter } = Form.Submitter({
    capability: manualChatSpaceCapabilities.chatSpace.destroy,
    navigateOnSuccess: (saved, spacesHref: AppHref) => spacesHref,
})
