'use client'
import { Form } from '@/components/Form/Declared/Form'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'

export const CreateCommitteeChatSpaceSubmitter = Form.Submitter({ capability: committeeCapabilities.createChatSpace })

export const DestroyCommitteeChatSpaceSubmitter = Form.Submitter({ capability: committeeCapabilities.chatSpace.destroy })
