'use server'
import { eventSeatingOperations } from '@/services/events/seating/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const openEventSeatingWishesAction = makeAction(eventSeatingOperations.openWishes)
export const updateEventSeatingWishesAction = makeAction(eventSeatingOperations.updateWishes)
export const saveEventSeatingPlanAction = makeAction(eventSeatingOperations.savePlan)
export const setEventSeatingPublishedAction = makeAction(eventSeatingOperations.setPublished)
