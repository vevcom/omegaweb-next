'use client'
import { Form } from '@/components/Form/Declared/Form'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'

export const { Submitter: CreateCommitteeChatSpaceSubmitter } = Form.Submitter({
    capability: committeeCapabilities.createChatSpace,
})

export const { Submitter: DestroyCommitteeChatSpaceSubmitter } = Form.Submitter({
    capability: committeeCapabilities.chatSpace.destroy,
})
