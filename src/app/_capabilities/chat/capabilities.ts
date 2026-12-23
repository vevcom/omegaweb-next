import { chatContract } from '@/services/chat/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const chatCapabilities = defineCapabilities(chatContract, {})
