'use client'
import { EventSetupSubmitter } from './EventSetupSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUpProvider from '@/contexts/PopUp'
import { withNothingPicked } from '@/services/events/auth'
import { variantSetupsOf } from '@/services/events/setupDraft'
import { readLocationMap } from '@/lib/maps/locationMap'
import { useState } from 'react'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { EventAccess, EventDetailed, LinkableEvent, LinkedEvent } from '@/services/events/types'
import type { SlotBoard } from '@/services/events/slots/types'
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
        'id' | 'kind' | 'name' | 'location' | 'eventStart' | 'eventEnd' | 'canBeViewedBy' | 'hostedByCommitteeId'
        | 'waitingList' | 'bindingRegistration' | 'requiresPhoneNumber' | 'allowRegistrationInMultipleVariants'
        | 'updatedAt' | 'tags' | 'locationMap' | 'variants' | 'ledgerAccount' | 'company'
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
    /** The slots of each slotted variant by its id, with who holds them, for placing them in new ones. */
    slotBoards: Record<number, SlotBoard>,
    /** The event this one is linked to, or null for none and for one the session may not see. */
    linkedEvent: LinkedEvent | null,
    /** Whether registering takes a seat on the linked event, which is false when the session may not see it. */
    requiresLinkedEventSeat: boolean,
    /** The events the event may be linked to, when its kind links to another. */
    linkable: LinkableEvent[],
}

/** What the body of the form is given: the event, and where to say what the save must be confirmed with. */
export type BodyProps = PropTypes & { askBeforeSave: (question: string | null) => void }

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
    const [question, askBeforeSave] = useState<string | null>(null)

    // The form is in a pop-up itself, which a pop-up opened from the app's provider would replace, so
    // the company and the linked event are picked in a provider of its own. It shows those pop-ups before
    // the form rather than in it, where their buttons and Enter would submit the form.
    return <PopUpProvider><Form.Form
        submitter={Submitter.bind(EventSetupSubmitter, {
            params: { id: event.id },
            authorizerData: withNothingPicked(access),
        })}
        submitText="Lagre"
        className="flex flex-col min-h-full"
        saveBar
        confirmation={question === null ? undefined : { confirm: true, text: question }}
        refreshOnSuccess
        navigateWith={{ config, id: event.id, kind: event.kind }}
        defaultValues={{
            basedOnUpdatedAt: event.updatedAt,
            name: event.name,
            location: event.location ?? '',
            eventStart: event.eventStart,
            eventEnd: event.eventEnd,
            hostedByCommitteeId: event.hostedByCommitteeId,
            companyId: event.company?.id ?? null,
            requiresLinkedEventSeat: props.requiresLinkedEventSeat,
            locationMap: readLocationMap(event.locationMap),
            tagIds: eventTags
                .filter(tag => event.tags.some(other => other.id === tag.id))
                .map(tag => tag.id),
            notifyAboutChange: false,
            waitingList: event.waitingList,
            bindingRegistration: event.bindingRegistration,
            requiresPhoneNumber: event.requiresPhoneNumber,
            allowRegistrationInMultipleVariants: event.allowRegistrationInMultipleVariants,
            variants: variantSetupsOf(event.variants),
            ledgerAccountSelection: event.ledgerAccount?.id ?? null,
            canBeViewedBy: event.canBeViewedBy,
            // A fallback is never the form's to save or check.
            ...(adminVisibilityKnown ? { adminRequirements: access.adminVisibility.requirements } : {}),
        }}
        props={{ ...props, askBeforeSave }}
    /></PopUpProvider>
}
