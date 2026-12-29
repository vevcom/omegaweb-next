'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventRoutes } from '@/pageKits/events/routes'
import { eventRoutesFrom } from '@/pageKits/events/routesOfEvent'
import { eventKindOptions } from '@/services/events/kinds'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { Committee } from '@/prisma-generated-pn-types'

export const DestroyEventSubmitter = Submitter.fromCapability({
    capability: eventCapabilities.destroy,
    navigateOnSuccess: (saved, config: EventPagesConfig) => eventRoutes(config).list.href,
})

export const CreateEventSubmitter = Submitter.fromCapability(
    {
        capability: eventCapabilities.create,
        navigateOnSuccess: (saved, config: EventPagesConfig, event) => (
            eventRoutesFrom(config, event).event(event).href
        ),
    },
    ({ Field }) => ({ committees }: {
        committees: Pick<Committee, 'id' | 'name'>[] | null,
    }) => <>
        <Field kind="select" name="kind" label="Type" options={eventKindOptions} />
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
    </>,
)
