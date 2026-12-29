'use client'
import { CreateEventSubmitter } from './EventSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { Committee } from '@/prisma-generated-pn-types'

/**
 * Creates a draft from a kind and a name. The kind is that of the pages unless another is picked,
 * and is the one thing here that cannot be changed later. The rest is filled in on the event's
 * page, and is checked when it is published. The creator's own committee is offered as the host,
 * which then administrates the draft. Without one the draft is the creator's alone until it gets one.
 */
export default function CreateEventForm({ config, creatorId, committees, defaultHostCommitteeId }: {
    /** The event pages the form is on, which link to the event once it is created. */
    config: EventPagesConfig,
    /** The user creating it, or null for a session with no user. */
    creatorId: number | null,
    /** The committees to choose the host from, or null when they could not be read (they take COMMITTEE_USE). */
    committees: Committee[] | null,
    /** The creator's own committee among them, if any. */
    defaultHostCommitteeId: number | null,
}) {
    return <Form.Form
        submitter={Submitter.bind(CreateEventSubmitter, {
            params: { createdById: creatorId ?? undefined },
            authorizerData: { callerId: creatorId ?? undefined, setsCompany: false },
        })}
        title={texts.newEvent}
        className="min-w-[min(80vw,28rem)]"
        submitText={texts.createDraft}
        navigateWith={config}
        refreshOnSuccess
        defaultValues={{
            kind: config.defaultKind,
            hostedByCommitteeId: defaultHostCommitteeId,
        }}
        props={{ committees }}
    />
}
