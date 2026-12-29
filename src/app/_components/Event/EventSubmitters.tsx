'use client'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventLinks } from '@/pageKits/events/links'
import { eventKindOptions } from '@/services/events/kinds'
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
    ({ Field }) => ({ committees }: {
        committees: Pick<Committee, 'id' | 'name'>[] | null,
    }) => <>
        <Field kind="select" name="kind" label={texts.kind} options={eventKindOptions} />
        <Field kind="string" name="name" label={texts.name} />
        {committees && <Field
            kind="select"
            name="hostedByCommitteeId"
            label={texts.hostedBy}
            options={[
                { value: null, label: texts.noCommittee },
                ...committees.map(committee => ({ value: committee.id, label: committee.name })),
            ]}
        />}
    </>,
)
