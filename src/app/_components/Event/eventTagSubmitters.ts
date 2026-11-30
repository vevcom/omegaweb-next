'use client'
import { Form } from '@/components/Form/Declared/Form'
import { eventTagCapabilities } from '@/capabilities/events/tags/capabilities'

export const [CreateEventTagSubmitter, CreateEventTagField] = Form.Submitter({
    capability: eventTagCapabilities.create,
})

export const [UpdateEventTagSubmitter, UpdateEventTagField] = Form.Submitter({
    capability: eventTagCapabilities.update,
})

export const [DestroyEventTagSubmitter] = Form.Submitter({
    capability: eventTagCapabilities.destroy,
})
