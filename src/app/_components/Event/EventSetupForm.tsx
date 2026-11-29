'use client'
import { EventAccessOfSessions, EventQuotaVisibilities, EventSeenBy } from './EventAccessOverview'
import EventPaymentFields from './EventPaymentFields'
import EventRegistrationFields from './EventRegistrationFields'
import EventTagComponent from './EventTag'
import { EventSetupField, EventSetupSubmitter, useEventSetupValue } from './eventSetupSubmitters'
import { eventSetupOf, variantSetupsOf } from '@/services/events/setupDraft'
import { Form } from '@/components/Form/Declared/Form'
import { eventCanBeViewedByOptions } from '@/services/events/constants'
import { eventSetupChecks, setupStatuses } from '@/services/events/publishProblems'
import { useTabs } from '@/components/UI/Tabs'
import { readLocationMap } from '@/lib/maps/locationMap'
import { useEffect } from 'react'
import type { RegistrationCounts } from './EventSetupKinds'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { SetupPart } from '@/services/events/publishProblems'
import type { EventAccess, EventDetailed } from '@/services/events/types'
import type { Committee, EventTag, LedgerAccount } from '@/prisma-generated-pn-types'

/** The tabs of the form, for the Tabs around it. */
export const eventSetupTabs = [
    { key: 'about', label: 'Om arrangementet' },
    { key: 'rules', label: 'Regler' },
    { key: 'registration', label: 'Påmelding' },
    { key: 'payment', label: 'Betaling' },
    { key: 'access', label: 'Hvem kan hva' },
]

/** The tab each part of the setup is put right on, for the dots on the tabs. */
const tabOfPart = {
    time: 'about',
    location: 'about',
    visibility: 'access',
    registration: 'registration',
    payment: 'payment',
    administrators: 'access',
} as const satisfies Record<SetupPart, string>

export type PropTypes = {
    event: Pick<EventDetailed,
        'id' | 'name' | 'location' | 'eventStart' | 'eventEnd' | 'canBeViewedBy' | 'hostedByCommitteeId'
        | 'waitingList' | 'bindingRegistration' | 'allowRegistrationInMultipleVariants' | 'updatedAt'
        | 'tags' | 'locationMap' | 'variants' | 'ledgerAccount'
    >,
    access: EventAccess,
    /** Whether the admin visibility could be read, so that the form never saves a fallback over it. */
    adminVisibilityKnown: boolean,
    config: EventPagesConfig,
    eventTags: EventTag[],
    /** The committees to choose the host from, or null when they could not be read (they take COMMITTEE_USE). */
    committees: Committee[] | null,
    /** The group accounts the session may link the event to. */
    ledgerAccounts: Pick<LedgerAccount, 'id' | 'name'>[],
}

/**
 * Everything that sets up an event, in one form over the tabs of `eventSetupTabs`. It holds all of
 * it until it is saved, and saves it together, so a change refused anywhere saves nothing. It sends
 * the `updatedAt` of the event it started from with the save, which is refused if the event has
 * been saved since, and takes the event as it is saved once the page is back. A change not yet saved
 * is kept when the event is saved elsewhere, such as published, and discard then takes the event as
 * it is saved.
 */
export default function EventSetupForm({
    event,
    access,
    adminVisibilityKnown,
    config,
    eventTags,
    committees,
    ledgerAccounts,
}: PropTypes) {
    const lockedTag = config.lockedTag
    const isLocked = (tag: EventTag) => lockedTag !== null && tag.special === lockedTag
    const counts = registrationCountsOf(event.variants)

    return <EventSetupSubmitter
        params={{ id: event.id }}
        authorizerData={access}
        submitText="Lagre"
        className="flex flex-col min-h-full"
        saveBar
        refreshOnSuccess
        navigateWith={{ config, id: event.id }}
        defaultValues={{
            basedOnUpdatedAt: event.updatedAt,
            name: event.name,
            location: event.location ?? '',
            eventStart: event.eventStart,
            eventEnd: event.eventEnd,
            hostedByCommitteeId: event.hostedByCommitteeId,
            locationMap: readLocationMap(event.locationMap),
            tagIds: eventTags
                .filter(tag => isLocked(tag) || event.tags.some(other => other.id === tag.id))
                .map(tag => tag.id),
            notifyAboutChange: false,
            waitingList: event.waitingList,
            bindingRegistration: event.bindingRegistration,
            allowRegistrationInMultipleVariants: event.allowRegistrationInMultipleVariants,
            variants: variantSetupsOf(event.variants),
            ledgerAccountSelection: event.ledgerAccount?.id ?? null,
            canBeViewedBy: event.canBeViewedBy,
            adminRequirements: access.adminVisibility.requirements,
        }}
    >
        <SetupDots event={event} access={access} />
        <Form.Tab tab="about">
            <Form.Section legend="Om arrangementet" columns={2}>
                <EventSetupField kind="string" name="name" label="Navn" />
                <EventSetupField kind="string" name="location" label="Sted" />
                <EventSetupField kind="date" name="eventStart" label="Start" includeTime required />
                <EventSetupField kind="date" name="eventEnd" label="Slutt" includeTime required />
                {/*
                  * Left out when the committees could not be read: offered without the committee
                  * of the event, the select would submit its first option and clear it.
                  */}
                {committees && <EventSetupField
                    kind="select"
                    name="hostedByCommitteeId"
                    label="Arrangeres av"
                    options={[
                        { value: null, label: 'Ingen komité' },
                        ...committees.map(committee => ({ value: committee.id, label: committee.name })),
                    ]}
                />}
            </Form.Section>
            <Form.Section legend="Kart">
                <EventSetupField kind="locationMap" name="locationMap" label="Kart" />
            </Form.Section>
            <Form.Section legend="Tagger">
                <EventSetupField
                    kind="choices"
                    name="tagIds"
                    label="Tagger"
                    options={eventTags.map(tag => ({
                        value: tag.id,
                        label: <EventTagComponent eventTag={tag} />,
                        disabled: isLocked(tag),
                    }))}
                />
            </Form.Section>
            <Form.Section legend="Varsling">
                <EventSetupField kind="boolean" name="notifyAboutChange" label="Varsle de påmeldte om endringen" />
                <p className="m-0 text-s text-base-content/80">
                    Endrer du tid eller sted, bør de som er meldt på få beskjed. De får varselet i kanalen for viktig
                    informasjon om arrangementet.
                </p>
            </Form.Section>
        </Form.Tab>

        <Form.Tab tab="rules">
            <Form.Section legend="Påmelding" columns={2}>
                <EventSetupField kind="boolean" slider name="waitingList" label="Venteliste" />
                <EventSetupField kind="boolean" slider name="bindingRegistration" label="Bindende påmelding" />
                <EventSetupField
                    kind="boolean"
                    slider
                    name="allowRegistrationInMultipleVariants"
                    label="Plass i flere varianter"
                />
            </Form.Section>
        </Form.Tab>

        <Form.Tab tab="registration">
            <EventRegistrationFields eventStart={event.eventStart} counts={counts} />
        </Form.Tab>

        <Form.Tab tab="payment">
            <EventPaymentFields ledgerAccount={event.ledgerAccount} ledgerAccounts={ledgerAccounts} />
        </Form.Tab>

        <Form.Tab tab="access">
            <Form.Section legend="Hvem kan se arrangementet">
                <div className="max-w-[300px]">
                    <EventSetupField
                        kind="select"
                        name="canBeViewedBy"
                        label="Synlig for"
                        options={eventCanBeViewedByOptions}
                    />
                </div>
                {adminVisibilityKnown && <ShownAccess access={access} part="seenBy" />}
            </Form.Section>
            <div className="flex flex-col gap-2 pb-4">
                <p className="m-0 font-medium">Hvem kan melde seg på</p>
                <ShownAccess access={access} part="quotas" />
            </div>
            {adminVisibilityKnown ? <div className="flex flex-col gap-3 pb-4">
                <p className="m-0 font-medium">Hvem kan administrere arrangementet</p>
                <p className="m-0 text-s text-base-content/80">
                    Uten grupper kan bare de med rettigheten EVENT_ADMIN administrere arrangementet.
                </p>
                <EventSetupField kind="adminVisibility" name="adminRequirements" label="Hvem kan administrere" />
            </div> : <p className="m-0 text-base-content/80">Du kan ikke se hvem som administrerer arrangementet.</p>}
            {adminVisibilityKnown && <div className="flex flex-col gap-2 pb-4">
                <p className="m-0 font-medium">Slik blir det</p>
                <ShownAccess access={access} part="sessions" />
            </div>}
        </Form.Tab>
        <EventSetupField kind="hidden" name="basedOnUpdatedAt" label="Sist lagret" />
    </EventSetupSubmitter>
}

/** The dots on the tabs, which say what is missing or odd about the setup as the form has it. */
function SetupDots({ event, access }: Pick<PropTypes, 'event' | 'access'>) {
    const { reportDots } = useTabs()
    const setup = eventSetupOf({
        location: useEventSetupValue('location'),
        eventStart: useEventSetupValue('eventStart'),
        eventEnd: useEventSetupValue('eventEnd'),
        canBeViewedBy: useEventSetupValue('canBeViewedBy'),
        ledgerAccountSelection: useEventSetupValue('ledgerAccountSelection'),
        variants: useEventSetupValue('variants'),
        adminRequirements: useEventSetupValue('adminRequirements'),
    }, { ...event, adminVisibility: access.adminVisibility })
    const statuses = setupStatuses(eventSetupChecks(setup), tabOfPart)
    // Told only of what differs, so this runs after every render.
    useEffect(() => reportDots(statuses))
    return null
}

/** What who sees and administrates the event, as the form has it, gives. */
function ShownAccess({ access, part }: { access: EventAccess, part: 'seenBy' | 'quotas' | 'sessions' }) {
    const canBeViewedBy = useEventSetupValue('canBeViewedBy') ?? access.canBeViewedBy
    const adminRequirements = useEventSetupValue('adminRequirements') ?? access.adminVisibility.requirements
    const variants = useEventSetupValue('variants') ?? []
    const shown = {
        ...access,
        canBeViewedBy,
        // The save refuses an empty editor, so until then no one is shown as administrating.
        adminVisibility: { requirements: adminRequirements.length > 0 ? adminRequirements : [{ conditions: [] }] },
        quotaVisibilities: variants.flatMap(variant => variant.quotas.map(quota => ({
            requirements: quota.visibilityRequirements ?? [],
        }))),
    }
    if (part === 'seenBy') return <EventSeenBy access={shown} />
    if (part === 'quotas') return <EventQuotaVisibilities variants={variants} />
    return <EventAccessOfSessions access={shown} />
}

function registrationCountsOf(variants: PropTypes['event']['variants']): RegistrationCounts {
    return {
        variants: Object.fromEntries(variants.map(variant => [variant.id, {
            registrations: variant.numOfRegistrations,
            waiting: variant.numOnWaitingList,
        }])),
        quotas: Object.fromEntries(variants.flatMap(variant => variant.quotas.map(quota => (
            [quota.id, quota.numOfRegistrations]
        )))),
    }
}
