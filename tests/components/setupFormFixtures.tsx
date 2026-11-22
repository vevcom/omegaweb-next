import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import EventSetupForm, { eventSetupTabs } from '@/components/Event/EventSetupForm'
import PopUp from '@/components/PopUp/PopUp'
import Tabs from '@/components/UI/Tabs'
import PopUpProvider from '@/contexts/PopUp'
import { prisma } from '@/prisma-pn-client-instance'
import { readEventAccess } from '@/services/events/access'
import { eventOperations } from '@/services/events/operations'
import { eventSlotOperations } from '@/services/events/slots/operations'
import type { PropTypes } from '@/components/Event/EventSetupForm'

/** What the setup form is given of an event, as its page reads it. */
export async function setupOf(eventId: number): Promise<PropTypes> {
    const event = await eventOperations.read.internalCall({ params: { id: eventId } })
    const slotBoards: PropTypes['slotBoards'] = {}
    for (const { id, registrationType } of event.variants) {
        if (registrationType !== 'SLOTTED') continue
        slotBoards[id] = await eventSlotOperations.readBoard.internalCall({ params: { variantId: id } })
    }
    return {
        event,
        access: await readEventAccess.internalCall({ prisma, params: { id: eventId } }),
        adminVisibilityKnown: true,
        config: omegaEventPages,
        eventTags: [],
        committees: null,
        ledgerAccounts: [],
        slotBoards,
        companyPresentation: null,
        linkable: [],
        requiresPresentationSeat: false,
    }
}

/** The setup form in a pop-up of the app's own provider, opened by "Administrer", as on the event's page. */
export function SetupFormInPopUp(setup: PropTypes) {
    return <PopUpProvider>
        <PopUp popUpKey="admin" customShowButton={open => <button type="button" onClick={open}>Administrer</button>}>
            <Tabs tabs={eventSetupTabs} label="Administrer"><EventSetupForm {...setup} /></Tabs>
        </PopUp>
    </PopUpProvider>
}
