'use client'
import { Form } from '@/components/Form/Declared/Form'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'

export const CreateCommitteeChatSpaceSubmitter = Form.NewSubmitter({ capability: committeeCapabilities.createChatSpace })

export const DestroyCommitteeChatSpaceSubmitter = Form.NewSubmitter({ capability: committeeCapabilities.chatSpace.destroy })
