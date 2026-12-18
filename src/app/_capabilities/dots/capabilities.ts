import { createDotAction, destroyDotAction, updateDotAction } from './actions'
import { dotContract } from '@/services/dots/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const dotCapabilities = defineCapabilities(dotContract, {
    create: createDotAction,
    update: updateDotAction,
    destroy: destroyDotAction,
})
