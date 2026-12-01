import { createEventTagAction, destroyEventTagAction, updateEventTagAction } from './actions'
import { eventTagContract } from '@/services/events/tags/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const eventTagCapabilities = defineCapabilities(eventTagContract, {
    create: createEventTagAction,
    update: updateEventTagAction,
    destroy: destroyEventTagAction,
})
