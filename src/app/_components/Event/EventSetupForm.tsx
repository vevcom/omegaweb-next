'use client'
import { EventSetupSubmitter } from './EventSetupSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { variantSetupsOf } from '@/services/events/setupDraft'
import { readLocationMap } from '@/lib/maps/locationMap'
import type { EventPagesConfig } from '@/pageKits/events/config'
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
export default function EventSetupForm(props: PropTypes) {
    const { event, access, adminVisibilityKnown, config, eventTags } = props
    const lockedTag = config.lockedTag
    const isLocked = (tag: EventTag) => lockedTag !== null && tag.special === lockedTag

    return <Form.Form
        submitter={Submitter.bind(EventSetupSubmitter, { params: { id: event.id }, authorizerData: access })}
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
            // A fallback is never the form's to save or check.
            ...(adminVisibilityKnown ? { adminRequirements: access.adminVisibility.requirements } : {}),
        }}
        props={props}
    />
}
