'use client'
import EventSetupFields from './EventSetupFields'
import { eventSetupKinds } from './EventSetupKinds'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventLinks } from '@/pageKits/events/links'
import type { BodyProps as EventSetupProps } from './EventSetupForm'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { EventKind } from '@/prisma-generated-pn-types'

const eventSetupConfig = {
    capability: eventCapabilities.saveSetup,
    softCheck: eventCapabilities.setPublished,
    kinds: eventSetupKinds,
    // The page of the event is named by the event, so a save goes to it by the name saved.
    navigateOnSuccess: (
        saved: { name?: unknown },
        { config, id, kind }: { config: EventPagesConfig, id: number, kind: EventKind },
    ) => (typeof saved.name === 'string' ? eventLinks(config).event({ name: saved.name, id, kind }) : null),
}

/** What the body of the setup form and each part it is split into is given. */
export type EventSetupBody = Submitter.BodyOf<typeof eventSetupConfig, EventSetupProps>

export const EventSetupSubmitter = Submitter.fromCapability(eventSetupConfig, members => (props: EventSetupProps) => (
    <EventSetupFields members={members} props={props} />
))

export const SetEventPublishedSubmitter = Submitter.fromCapability(
    { capability: eventCapabilities.setPublished },
    ({ Field }) => <Field kind="hidden" name="published" label={texts.published} />,
)
