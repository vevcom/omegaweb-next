'use client'
import AdminSection from './AdminSection'
import { SetEventPublishedSubmitter } from './EventSetupSubmitters'
import { DestroyEventSubmitter } from './EventSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { EventAccess, EventDetailed } from '@/services/events/types'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    event: Pick<EventDetailed, 'id' | 'published'>,
    /** What the authorizer of publishing reads, with who administrates the event, which it takes to publish it. */
    access: EventAccess,
    config: EventPagesConfig,
    /** What publishing the event as it is saved would be refused with. */
    problems: string[],
}

/** Publishing the event once it has what it needs, and deleting it. */
export default function EventPublishing({ event, access, config, problems }: PropTypes) {
    return <div className="flex flex-col gap-4 min-w-0">
        <h2 className="m-0">Publisering</h2>

        <Form.Allowed submitter={Submitter.bind(SetEventPublishedSubmitter, { authorizerData: access })}>
            <AdminSection>
                <p>
                    {event.published && 'Arrangementet er publisert.'}
                    {!event.published && <>
                        Arrangementet er et utkast som bare administratorene
                        {access.companyId !== null && ' og bedriftens brukere'} ser.
                    </>}
                </p>
                {!event.published && problems.length > 0 && <>
                    <p className="font-medium">Dette mangler før det kan publiseres:</p>
                    <ul className="m-0 pl-5">
                        {problems.map(problem => <li key={problem}>{problem}</li>)}
                    </ul>
                </>}
                <Form.Form
                    submitter={Submitter.bind(SetEventPublishedSubmitter, {
                        params: { id: event.id },
                        authorizerData: access,
                    })}
                    defaultValues={{ published: !event.published }}
                    refreshOnSuccess
                    submitText={event.published ? 'Avpubliser' : 'Publiser'}
                    submitColor={event.published ? 'error' : 'success'}
                    disabled={!event.published && problems.length > 0}
                    confirmation={{
                        confirm: event.published,
                        text: 'Er du sikker på at du vil avpublisere dette arrangementet? '
                            + 'Det vil da bare være synlig for de som kan administrere det'
                            + `${access.companyId === null ? '' : ' og bedriftens brukere'}. `
                            + 'De påmeldte er fortsatt påmeldt, men kan ikke åpne arrangementet, og de får ikke beskjed.',
                    }}
                    className="w-auto!"
                />
            </AdminSection>
        </Form.Allowed>

        <Form.Allowed submitter={Submitter.bind(DestroyEventSubmitter, { authorizerData: access })}>
            <AdminSection title="Slett arrangementet">
                <p>
                    Arrangementet slettes med alle påmeldingene sine. Har noen betalt, må de meldes av først, så de
                    får pengene tilbake.
                </p>
                <Form.Form
                    submitter={Submitter.bind(DestroyEventSubmitter, { params: { id: event.id }, authorizerData: access })}
                    navigateWith={config}
                    refreshOnSuccess
                    submitText="Slett arrangementet"
                    submitColor="error"
                    confirmation={{
                        confirm: true,
                        text: 'Er du sikker på at du vil slette dette arrangementet?'
                    }}
                />
            </AdminSection>
        </Form.Allowed>
    </div>
}
