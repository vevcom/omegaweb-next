import { runCapability } from '@/auth/authorizer/capabilities'
import { withFallback } from '@/app/ServerPage'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventServerCapabilities } from '@/capabilities/events/serverCapabilities'
import { eventDeregistrationCapabilities } from '@/capabilities/events/deregistration/capabilities'
import { eventDeregistrationServerCapabilities } from '@/capabilities/events/deregistration/serverCapabilities'
import { eventRegistrationServerCapabilities } from '@/capabilities/events/registration/serverCapabilities'
import { eventSeatingServerCapabilities } from '@/capabilities/events/seating/serverCapabilities'
import { eventSlotServerCapabilities } from '@/capabilities/events/slots/serverCapabilities'
import { ledgerAccountServerCapabilities } from '@/capabilities/ledger/accounts/serverCapabilities'
import { withNothingPicked } from '@/services/events/auth'
import { eventKinds } from '@/services/events/kinds'
import { hasStarted } from '@/services/events/setupChecks'
import type { ServerPageSession } from '@/app/ServerPage'
import type { EventAccess, EventDetailed } from '@/services/events/types'

type EventAdministration = Awaited<ReturnType<typeof readForAdministrator>>

const noAdministration: EventAdministration = {
    ledgerAccounts: [],
    linkable: [],
    publishProblems: [],
    notAttended: null,
    statistics: null,
    seatingBoard: null,
    openDeregistrations: null,
    slotBoards: {},
}

/**
 * What the page of an event reads for those administrating it, or `noAdministration` for everyone else, so that no
 * one else is made to ask for it and be refused.
 */
export async function readEventAdministration(
    event: EventDetailed,
    access: EventAccess,
    session: ServerPageSession,
): Promise<EventAdministration> {
    const administers = runCapability(session, {
        capability: eventCapabilities.saveSetup,
        authorizerData: withNothingPicked(access),
    }).authorized
    return administers ? await readForAdministrator(event, access, session) : noAdministration
}

/** Reads one after the other. */
async function readForAdministrator(event: EventDetailed, access: EventAccess, session: ServerPageSession) {
    const eventHasEnded = hasStarted(event) && event.eventEnd < new Date()
    const mayReadDeregistrations = runCapability(session, {
        capability: eventDeregistrationCapabilities.readOpenOfEvent,
        authorizerData: access,
    }).authorized

    return {
        ledgerAccounts: await withFallback(ledgerAccountServerCapabilities.readAccessible({
            params: { includeGroupAccounts: true, includeUserAccounts: false },
        }), []),
        linkable: eventKinds[event.kind].linksTo
            ? await withFallback(eventServerCapabilities.readLinkable({ params: { id: event.id } }), [])
            : [],
        publishProblems: await eventServerCapabilities.readPublishProblems({ params: { id: event.id } }),
        // For giving dots after the event.
        notAttended: event.takesRegistration && eventHasEnded
            ? await withFallback(
                eventRegistrationServerCapabilities.readNotAttended({ params: { eventId: event.id } }),
                null,
            )
            : null,
        statistics: event.takesRegistration
            ? await withFallback(eventServerCapabilities.readStatistics({ params: { id: event.id } }), null)
            : null,
        seatingBoard: event.takesRegistration
            ? await withFallback(eventSeatingServerCapabilities.readBoard({ params: { id: event.id } }), null)
            : null,
        openDeregistrations: event.takesRegistration && mayReadDeregistrations
            ? await withFallback(
                eventDeregistrationServerCapabilities.readOpenOfEvent({ params: { eventId: event.id } }),
                null,
            )
            : null,
        slotBoards: await readSlotBoards(event),
    }
}

/** For placing those who hold a slot in new ones, moving one to a free one, and registering others in one. */
async function readSlotBoards(event: EventDetailed) {
    return Object.fromEntries(await Promise.all(event.variants
        .filter(variant => variant.registrationType === 'SLOTTED')
        .map(async variant => [
            variant.id,
            await withFallback(
                eventSlotServerCapabilities.readBoard({ params: { variantId: variant.id } }),
                { slots: [], withoutSlot: [] },
            ),
        ] as const)))
}
