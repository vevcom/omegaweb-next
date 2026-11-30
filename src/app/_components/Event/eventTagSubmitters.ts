'use client'
import { Form } from '@/components/Form/Declared/Form'
import { eventTagCapabilities } from '@/capabilities/events/tags/capabilities'

export const { Submitter: CreateEventTagSubmitter, Field: CreateEventTagField } = Form.Submitter({
    capability: eventTagCapabilities.create,
})

export const { Submitter: UpdateEventTagSubmitter, Field: UpdateEventTagField } = Form.Submitter({
    capability: eventTagCapabilities.update,
})

export const { Submitter: DestroyEventTagSubmitter } = Form.Submitter({
    capability: eventTagCapabilities.destroy,
})
