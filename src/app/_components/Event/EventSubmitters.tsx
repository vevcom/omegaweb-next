'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventLinks } from '@/pageKits/events/links'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { Committee } from '@/prisma-generated-pn-types'

export const DestroyEventSubmitter = Submitter.fromCapability({
    capability: eventCapabilities.destroy,
    navigateOnSuccess: (saved, config: EventPagesConfig) => eventLinks(config).list(),
})

export const CreateEventSubmitter = Submitter.fromCapability(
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
        <Field kind="hidden" name="kind" label="Type" />
        {lockedTag && <Field kind="hidden" name="tagIds" label="Tagger" />}
    </>,
)
