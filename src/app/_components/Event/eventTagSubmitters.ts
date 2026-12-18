'use client'
import { Form } from '@/components/Form/Declared/Form'
import { eventTagCapabilities } from '@/capabilities/events/tags/capabilities'

export const {
    Submitter: CreateEventTagSubmitter,
    Field: CreateEventTagField,
    Allowed: CreateEventTagAllowed,
} = Form.Submitter({
    capability: eventTagCapabilities.create,
})

export const {
    Submitter: UpdateEventTagSubmitter,
    Field: UpdateEventTagField,
    Allowed: UpdateEventTagAllowed,
} = Form.Submitter({
    capability: eventTagCapabilities.update,
})

export const { Submitter: DestroyEventTagSubmitter, Allowed: DestroyEventTagAllowed } = Form.Submitter({
    capability: eventTagCapabilities.destroy,
})
