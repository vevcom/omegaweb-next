import { saveEventSetupAction, setEventPublishedAction } from './actions'
import { readArchivedEventsPageAction } from '@/services/events/actions'
import { eventContract } from '@/services/events/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const eventCapabilities = defineCapabilities(eventContract, {
    saveSetup: saveEventSetupAction,
    setPublished: setEventPublishedAction,
    readManyArchivedPage: readArchivedEventsPageAction,
})
