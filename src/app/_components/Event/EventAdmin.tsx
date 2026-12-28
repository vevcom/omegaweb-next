'use client'
import EventNotificationsAdmin from './EventNotificationsAdmin'
import EventPublishing from './EventPublishing'
import EventSeating from './EventSeating'
import EventSetupForm, { eventSetupTabs } from './EventSetupForm'
import EventStatistics from './EventStatistics'
import ManualRegistrationForm from './ManualRegistrationForm'
import Tabs, { TabPanel } from '@/components/UI/Tabs'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventSetupCheckedOf } from '@/services/events/setupDraft'
import { missingOf } from '@/services/softCheck'
import type { PropTypes as SetupFormPropTypes } from './EventSetupForm'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'
import type { SeatingBoard } from '@/services/events/seating/types'
import type { SlotOfVariant } from '@/services/events/slots/types'
import type { VariantStatistics } from '@/services/events/statistics'
import type { EventDetailed } from '@/services/events/types'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = Omit<SetupFormPropTypes, 'event'> & {
    event: EventDetailed,
    eventHref: AppHref,
    allowed: AllowedCapabilitiesJsObject<
        'saveSetup' | 'setPublished' | 'destroy' | 'registerAsAdmin' | 'registerGuest'
        | 'createNotification'
    >,
    /** Null when the event takes no registration, or they could not be read. */
    statistics: VariantStatistics[] | null,
    seatingBoard: SeatingBoard | null,
    /** The slots of each slotted variant, by its id. */
    slotsOfVariants: Record<number, SlotOfVariant[]>,
}

/**
 * Everything those who administrate an event can do with it, on one set of tabs. Setting it up is
 * one form over several tabs. Registering others, publishing and deleting are done on the spot, next to the statistics.
 */
export default function EventAdmin({
    event,
    eventHref,
    allowed,
    statistics,
    seatingBoard,
    slotsOfVariants,
    ...setup
}: PropTypes) {
    const canSaveSetup = allowed.saveSetup.authorized
    const canRegisterOthers = allowed.registerAsAdmin.authorized || allowed.registerGuest.authorized
    const showRegisterOthers = event.takesRegistration && canRegisterOthers
    const showPublishing = allowed.setPublished.authorized || allowed.destroy.authorized
    const canNotify = allowed.createNotification.authorized
    const publishingDot = () => {
        if (event.published) return { level: 'ok' as const, label: 'Publisert' }
        const checked = eventSetupCheckedOf(event, setup.access.adminVisibility)
        return missingOf(eventCapabilities.setPublished.softCheck, checked).length > 0
            ? { level: 'missing' as const, label: 'Noe mangler før det kan publiseres' }
            : { level: 'warning' as const, label: 'Klart, men ikke publisert' }
    }

    return <div className="h-[calc(100svh-10rem)]">
        <Tabs
            label="Administrer arrangementet"
            tabs={[
                ...(canSaveSetup ? eventSetupTabs : []),
                ...(showRegisterOthers ? [{ key: 'others', label: 'Meld på andre' }] : []),
                ...(statistics ? [{ key: 'statistics', label: 'Statistikk' }] : []),
                ...(seatingBoard ? [{ key: 'seating', label: 'Bordplassering' }] : []),
                ...(canNotify ? [{ key: 'notifications', label: 'Varsle' }] : []),
                ...(showPublishing ? [{ key: 'publishing', label: 'Publisering', dot: publishingDot() }] : []),
            ]}
        >
            {canSaveSetup && <TabPanel tab={eventSetupTabs.map(tab => tab.key)}>
                <EventSetupForm event={event} {...setup} />
            </TabPanel>}

            {showRegisterOthers && <TabPanel tab="others">
                <ManualRegistrationForm
                    eventId={event.id}
                    variants={event.variants}
                    slotsOfVariants={slotsOfVariants}
                    access={setup.access}
                />
            </TabPanel>}

            {statistics && <TabPanel tab="statistics">
                <EventStatistics variants={statistics} eventStart={event.eventStart} />
            </TabPanel>}

            {seatingBoard && <TabPanel tab="seating">
                <EventSeating eventId={event.id} access={setup.access} board={seatingBoard} />
            </TabPanel>}

            {canNotify && <TabPanel tab="notifications">
                <EventNotificationsAdmin event={event} eventHref={eventHref} access={setup.access} />
            </TabPanel>}

            {showPublishing && <TabPanel tab="publishing">
                <EventPublishing
                    event={event}
                    access={setup.access}
                    config={setup.config}
                />
            </TabPanel>}
        </Tabs>
    </div>
}
