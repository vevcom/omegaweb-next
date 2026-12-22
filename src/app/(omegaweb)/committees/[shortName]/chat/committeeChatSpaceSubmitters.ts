'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'

export const CreateCommitteeChatSpaceSubmitter = Submitter.fromCapability({
    capability: committeeCapabilities.createChatSpace,
})

export const DestroyCommitteeChatSpaceSubmitter = Submitter.fromCapability({
    capability: committeeCapabilities.chatSpace.destroy,
})
