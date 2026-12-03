'use client'
import { eventSetupKinds } from './EventSetupKinds'
import { Form } from '@/components/Form/Declared/Form'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventLinks } from '@/pageKits/events/links'
import type { EventPagesConfig } from '@/pageKits/events/config'

export const {
    Submitter: EventSetupSubmitter,
    Field: EventSetupField,
    Show: EventSetupShow,
    List: EventSetupList,
    Values: EventSetupValues,
} = Form.Submitter({
    capability: eventCapabilities.saveSetup,
    softCheck: eventCapabilities.setPublished,
    kinds: eventSetupKinds,
    // The page of the event is named by the event, so a save goes to it by the name saved.
    navigateOnSuccess: (saved, { config, id }: { config: EventPagesConfig, id: number }) => (
        typeof saved.name === 'string' ? eventLinks(config).event({ name: saved.name, id }) : null
    ),
})

export const {
    Submitter: SetEventPublishedSubmitter,
    Field: SetEventPublishedField,
    Allowed: SetEventPublishedAllowed,
} = Form.Submitter({
    capability: eventCapabilities.setPublished,
})
