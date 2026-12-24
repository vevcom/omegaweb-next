'use server'
import { eventOperations } from '@/services/events/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const saveEventSetupAction = makeAction(eventOperations.saveSetup)
export const setEventPublishedAction = makeAction(eventOperations.setPublished)
export const updateEventNameAction = makeAction(eventOperations.updateName)
export const updateEventCmsCoverImageAction = makeAction(eventOperations.updateCmsCoverImage)
export const updateEventParagraphContentAction = makeAction(eventOperations.updateParagraphContent)
export const readArchivedEventsPageAction = makeAction(eventOperations.readManyArchivedPage)
export const destroyEventAction = makeAction(eventOperations.destroy)
export const createEventAction = makeAction(eventOperations.create)
