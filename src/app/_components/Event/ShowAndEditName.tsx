'use client'
import { EventNameField, EventNameSubmitter, EventNameValues } from './eventNameSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import type { Event } from '@/prisma-generated-pn-types'
import type { EventAccess } from '@/services/events/types'
import type { EventPagesConfig } from '@/pageKits/events/config'

/** The event's name, which in edit mode is edited in place and saved with its button or Enter. */
export default function ShowAndEditName({ event, config, access }: {
    event: Pick<Event, 'id' | 'name'>,
    /** The event pages to go to once renamed, which differ between Omega's site and the career site. */
    config: EventPagesConfig,
    access: EventAccess,
}) {
    return (
        <EventNameSubmitter
            editMode
            fallback={<h1>{event.name}</h1>}
            params={{ id: event.id }}
            authorizerData={access}
            defaultValues={{ name: event.name }}
            navigateWith={config}
            submitButton={false}
            className="w-auto!"
        >
            <EventNameField kind="inPlaceText" name="name" label="Navn" as="h1" errorRoom={false} />
            <EventNameValues of={['name']}>{([name]) => (
                <EventNameValues of={['name']} saved>{([saved]) => name !== saved && (
                    // The room above the button is where the name's error is laid.
                    <div className="pt-8">
                        <Form.SubmitButton>Lagre</Form.SubmitButton>
                    </div>
                )}</EventNameValues>
            )}</EventNameValues>
        </EventNameSubmitter>
    )
}
