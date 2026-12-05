'use client'
import { Form } from '@/components/Form/Declared/Form'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventLinks } from '@/pageKits/events/links'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { Committee } from '@/prisma-generated-pn-types'

export const DestroyEventSubmitter = Form.NewSubmitter({
    capability: eventCapabilities.destroy,
    navigateOnSuccess: (saved, config: EventPagesConfig) => eventLinks(config).list(),
})

export const CreateEventSubmitter = Form.NewSubmitter(
    {
        capability: eventCapabilities.create,
        navigateOnSuccess: (saved, config: EventPagesConfig, event) => eventLinks(config).event(event),
    },
    ({ Field }) => ({ committees, lockedTag }: {
        committees: Pick<Committee, 'id' | 'name'>[] | null,
        lockedTag: boolean,
    }) => <>
        <Field kind="string" name="name" label="Navn" />
        {committees && <Field
            kind="select"
            name="hostedByCommitteeId"
            label="Arrangeres av"
            options={[
                { value: null, label: 'Ingen komité' },
                ...committees.map(committee => ({ value: committee.id, label: committee.name })),
            ]}
        />}
        {lockedTag && <Field kind="hidden" name="tagIds" label="Tagger" />}
    </>,
)
