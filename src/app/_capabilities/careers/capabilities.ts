import { careersContract } from '@/services/careers/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const careersCapabilities = defineCapabilities(careersContract, {})
