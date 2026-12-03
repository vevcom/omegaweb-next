import {
    openEventSeatingWishesAction,
    saveEventSeatingPlanAction,
    setEventSeatingPublishedAction,
    updateEventSeatingWishesAction,
} from './actions'
import { eventSeatingContract } from '@/services/events/seating/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const eventSeatingCapabilities = defineCapabilities(eventSeatingContract, {
    openWishes: openEventSeatingWishesAction,
    updateWishes: updateEventSeatingWishesAction,
    savePlan: saveEventSeatingPlanAction,
    setPublished: setEventSeatingPublishedAction,
})
