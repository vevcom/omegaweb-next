'use client'
import EventSetupFields from './EventSetupFields'
import { eventSetupKinds } from './EventSetupKinds'
import { Form } from '@/components/Form/Declared/Form'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventLinks } from '@/pageKits/events/links'
import type { PropTypes as EventSetupProps } from './EventSetupForm'
import type { EventPagesConfig } from '@/pageKits/events/config'

const eventSetupConfig = {
    capability: eventCapabilities.saveSetup,
    softCheck: eventCapabilities.setPublished,
    kinds: eventSetupKinds,
    // The page of the event is named by the event, so a save goes to it by the name saved.
    navigateOnSuccess: (saved: { name?: unknown }, { config, id }: { config: EventPagesConfig, id: number }) => (
        typeof saved.name === 'string' ? eventLinks(config).event({ name: saved.name, id }) : null
    ),
}

/** What the body of the setup form and each part it is split into is given. */
export type EventSetupBody = Form.BodyOf<typeof eventSetupConfig, EventSetupProps>

export const EventSetupSubmitter = Form.NewSubmitter(eventSetupConfig, members => (props: EventSetupProps) => (
    <EventSetupFields members={members} props={props} />
))

export const SetEventPublishedSubmitter = Form.NewSubmitter(
    { capability: eventCapabilities.setPublished },
    ({ Field }) => <Field kind="hidden" name="published" label="Publisert" />,
)
