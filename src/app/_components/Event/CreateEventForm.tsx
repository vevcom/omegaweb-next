'use client'
import { CreateEventField, CreateEventSubmitter } from './eventSubmitters'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { Committee, EventTag } from '@/prisma-generated-pn-types'

/**
 * Creates a draft from nothing but a name. The rest is filled in on the event's page, and is
 * checked when it is published. The creator's own committee is offered as the host, which then
 * administrates the draft. Without one the draft is the creator's alone until it gets one.
 */
export default function CreateEventForm({ config, creatorId, eventTags, committees, defaultHostCommitteeId }: {
    /** The event pages to navigate into once created. Under a locked tag the event must carry it. */
    config: EventPagesConfig,
    /** The user creating it, or null for a session with no user. */
    creatorId: number | null,
    eventTags: EventTag[],
    /** The committees to choose the host from, or null when they could not be read (they take COMMITTEE_USE). */
    committees: Committee[] | null,
    /** The creator's own committee among them, if any. */
    defaultHostCommitteeId: number | null,
}) {
    const lockedTag = eventTags.find(tag => config.lockedTag !== null && tag.special === config.lockedTag)

    return <CreateEventSubmitter
        params={{ createdById: creatorId ?? undefined }}
        authorizerData={{ callerId: creatorId ?? undefined }}
        title="Nytt arrangement"
        className="min-w-[min(80vw,28rem)]"
        submitText="Opprett utkast"
        navigateWith={config}
        refreshOnSuccess
        defaultValues={{
            hostedByCommitteeId: defaultHostCommitteeId,
            ...(lockedTag ? { tagIds: [lockedTag.id] } : {}),
        }}
    >
        <CreateEventField kind="string" name="name" label="Navn" />
        {committees && <CreateEventField
            kind="select"
            name="hostedByCommitteeId"
            label="Arrangeres av"
            options={[
                { value: null, label: 'Ingen komité' },
                ...committees.map(committee => ({ value: committee.id, label: committee.name })),
            ]}
        />}
        {lockedTag && <CreateEventField kind="hidden" name="tagIds" label="Tagger" />}
    </CreateEventSubmitter>
}
