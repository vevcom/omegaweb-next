'use client'
import { EventNameSubmitter } from './EventNameSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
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
        <Form.Form
            submitter={Submitter.bind(EventNameSubmitter, { params: { id: event.id }, authorizerData: access })}
            editMode
            fallback={<h1>{event.name}</h1>}
            defaultValues={{ name: event.name }}
            navigateWith={config}
            submitButton={false}
            className="w-auto!"
        />
    )
}
