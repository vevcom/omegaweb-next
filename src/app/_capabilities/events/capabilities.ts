import {
    createEventAction,
    destroyEventAction,
    readArchivedEventsPageAction,
    saveEventSetupAction,
    setEventPublishedAction,
    updateEventCmsCoverImageAction,
    updateEventNameAction,
    updateEventParagraphContentAction,
} from './actions'
import { eventContract } from '@/services/events/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const eventCapabilities = defineCapabilities(eventContract, {
    create: createEventAction,
    saveSetup: saveEventSetupAction,
    setPublished: setEventPublishedAction,
    updateName: updateEventNameAction,
    updateCmsCoverImage: updateEventCmsCoverImageAction,
    updateParagraphContent: updateEventParagraphContentAction,
    readManyArchivedPage: readArchivedEventsPageAction,
    destroy: destroyEventAction,
})
