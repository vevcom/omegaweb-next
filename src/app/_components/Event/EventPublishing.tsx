'use client'
import AdminSection from './AdminSection'
import { SetEventPublishedAllowed, SetEventPublishedField, SetEventPublishedSubmitter } from './eventSetupSubmitters'
import Form from '@/components/Form/Form'
import { destroyEventAction } from '@/services/events/actions'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventSetupCheckedOf } from '@/services/events/setupDraft'
import { missingOf } from '@/services/softCheck'
import { configureAction } from '@/services/configureAction'
import { eventLinks } from '@/pageKits/events/links'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'
import type { EventAccess, EventDetailed } from '@/services/events/types'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    event: Pick<EventDetailed,
        'id' | 'published' | 'location' | 'eventStart' | 'eventEnd' | 'canBeViewedBy' | 'ledgerAccount' | 'variants'
    >,
    /** What the rule of publishing reads, with who administrates the event, which it takes to publish it. */
    access: EventAccess,
    config: EventPagesConfig,
    allowed: AllowedCapabilitiesJsObject<'destroy'>,
}

/** Publishing the event once it has what it needs, and deleting it. */
export default function EventPublishing({ event, access, config, allowed }: PropTypes) {
    const problems = missingOf(eventCapabilities.setPublished.softCheck, eventSetupCheckedOf(event, access.adminVisibility))

    return <div className="flex flex-col gap-4 min-w-0">
        <h2 className="m-0">Publisering</h2>

        <SetEventPublishedAllowed authorizerData={access}>
            <AdminSection>
                <p>
                    {event.published
                        ? 'Arrangementet er publisert.'
                        : 'Arrangementet er et utkast som bare administratorene ser.'}
                </p>
                {!event.published && problems.length > 0 && <>
                    <p className="font-medium">Dette mangler før det kan publiseres:</p>
                    <ul className="m-0 pl-5">
                        {problems.map(problem => <li key={problem}>{problem}</li>)}
                    </ul>
                </>}
                <SetEventPublishedSubmitter
                    params={{ id: event.id }}
                    authorizerData={access}
                    defaultValues={{ published: !event.published }}
                    refreshOnSuccess
                    submitText={event.published ? 'Avpubliser' : 'Publiser'}
                    submitColor={event.published ? 'error' : 'success'}
                    disabled={!event.published && problems.length > 0}
                    className="w-auto!"
                >
                    <SetEventPublishedField kind="hidden" name="published" label="Publisert" />
                </SetEventPublishedSubmitter>
            </AdminSection>
        </SetEventPublishedAllowed>

        {allowed.destroy.authorized && <AdminSection title="Slett arrangementet">
            <p>
                Arrangementet slettes med alle påmeldingene sine. Har noen betalt, må de meldes av først, så de
                får pengene tilbake.
            </p>
            <Form
                action={configureAction(destroyEventAction, { params: { id: event.id } })}
                navigateOnSuccess={eventLinks(config).list()}
                submitText="Slett arrangementet"
                submitColor="error"
                confirmation={{
                    confirm: true,
                    text: 'Er du sikker på at du vil slette dette arrangementet?'
                }}
            />
        </AdminSection>}
    </div>
}
