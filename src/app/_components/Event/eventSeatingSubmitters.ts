'use client'
import { seatingKinds } from './SeatingKinds'
import { Form } from '@/components/Form/Declared/Form'
import { eventSeatingCapabilities } from '@/capabilities/events/seating/capabilities'

export const {
    Submitter: OpenSeatingWishesSubmitter,
    Field: OpenSeatingWishesField,
} = Form.Submitter({
    capability: eventSeatingCapabilities.openWishes,
})

export const {
    Submitter: SetSeatingPublishedSubmitter,
    Field: SetSeatingPublishedField,
} = Form.Submitter({
    capability: eventSeatingCapabilities.setPublished,
})

export const {
    Submitter: SaveSeatingPlanSubmitter,
    Field: SaveSeatingPlanField,
} = Form.Submitter({
    capability: eventSeatingCapabilities.savePlan,
    kinds: seatingKinds,
})

export const {
    Submitter: UpdateSeatingWishesSubmitter,
    Field: UpdateSeatingWishesField,
} = Form.Submitter({
    capability: eventSeatingCapabilities.updateWishes,
    kinds: seatingKinds,
})
