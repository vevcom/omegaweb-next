'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventRoutesFrom } from '@/pageKits/events/routesOfEvent'
import type { Event } from '@/prisma-generated-pn-types'
import type { EventAccess } from '@/services/events/types'
import type { EventPages } from '@/pageKits/events/config'

const EventNameSubmitter = Submitter.fromCapability(
    {
        capability: eventCapabilities.updateName,
        navigateOnSuccess: (saved, pages: EventPages, event) => (
            eventRoutesFrom(pages, event).event(event).href
        ),
    },
    ({ Field, Values }) => <>
        <Field kind="inPlaceText" name="name" label="Navn" as="h1" errorRoom={false} />
        <Values of={['name']}>{([name]) => (
            <Values of={['name']} saved>{([saved]) => name !== saved && (
                // The room above the button is where the name's error is laid.
                <div className="pt-8">
                    <Form.SubmitButton.Styled>Lagre</Form.SubmitButton.Styled>
                </div>
            )}</Values>
        )}</Values>
    </>,
)

/** The event's name, which in edit mode is edited in place and saved with its button or Enter. */
export default function ShowAndEditName({ event, pages, access }: {
    event: Pick<Event, 'id' | 'name'>,
    /** The event pages to go to once renamed, which differ between Omega's site and the career site. */
    pages: EventPages,
    access: EventAccess,
}) {
    return (
        <Form.Form
            submitter={Submitter.bind(EventNameSubmitter, { params: { id: event.id }, authorizerData: access })}
            editMode
            fallback={<h1>{event.name}</h1>}
            defaultValues={{ name: event.name }}
            navigateWith={pages}
            submitButton={false}
            refreshOnSuccess
            className="w-auto!"
        />
    )
}
