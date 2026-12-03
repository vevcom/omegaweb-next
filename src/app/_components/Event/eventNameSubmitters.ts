'use client'
import { Form } from '@/components/Form/Declared/Form'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventLinks } from '@/pageKits/events/links'
import type { EventPagesConfig } from '@/pageKits/events/config'

export const { Submitter: EventNameSubmitter, Field: EventNameField, Values: EventNameValues } = Form.Submitter({
    capability: eventCapabilities.updateName,
    navigateOnSuccess: (saved, config: EventPagesConfig, event) => eventLinks(config).event(event),
})
