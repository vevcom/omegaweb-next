'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventLinks } from '@/pageKits/events/links'
import type { EventPagesConfig } from '@/pageKits/events/config'

export const EventNameSubmitter = Form.Submitter(
    {
        capability: eventCapabilities.updateName,
        navigateOnSuccess: (saved, config: EventPagesConfig, event) => eventLinks(config).event(event),
    },
    ({ Field, Values }) => <>
        <Field kind="inPlaceText" name="name" label="Navn" as="h1" errorRoom={false} />
        <Values of={['name']}>{([name]) => (
            <Values of={['name']} saved>{([saved]) => name !== saved && (
                // The room above the button is where the name's error is laid.
                <div className="pt-8">
                    <Form.SubmitButton>Lagre</Form.SubmitButton>
                </div>
            )}</Values>
        )}</Values>
    </>,
)
