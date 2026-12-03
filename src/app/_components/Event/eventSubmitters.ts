'use client'
import { Form } from '@/components/Form/Declared/Form'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventLinks } from '@/pageKits/events/links'
import type { EventPagesConfig } from '@/pageKits/events/config'

export const {
    Submitter: DestroyEventSubmitter,
    Allowed: DestroyEventAllowed,
} = Form.Submitter({
    capability: eventCapabilities.destroy,
    navigateOnSuccess: (saved, config: EventPagesConfig) => eventLinks(config).list(),
})

export const {
    Submitter: CreateEventSubmitter,
    Field: CreateEventField,
    Allowed: CreateEventAllowed,
} = Form.Submitter({
    capability: eventCapabilities.create,
    navigateOnSuccess: (saved, config: EventPagesConfig, event) => eventLinks(config).event(event),
})
