'use client'
import { Form } from '@/components/Form/Declared/Form'
import type { ChatSpaceSubmitters } from './SpaceSubSubmitters'
import type { Rule } from '@/services/serviceContract'

/** Takes one member out of the space, and so out of its rooms. */
export function RemoveMember<EntryRule extends Rule, ImplementationParams>({ submitter, spaceId, userId, name }: {
    submitter: Form.BoundSubmitters<ChatSpaceSubmitters<EntryRule, ImplementationParams>['removeMembers']>,
    spaceId: number,
    userId: number,
    name: string,
}) {
    return <Form.Form
        submitter={submitter}
        params={{ spaceId }}
        defaultValues={{ userIds: [userId] }}
        className="w-auto!"
        submitText="Fjern"
        submitColor="error"
        refreshOnSuccess
        confirmation={{ confirm: true, text: `Fjerne ${name} fra chatområdet og rommene i det?` }}
    />
}

/** Adds one user to the space. */
export function AddMember<EntryRule extends Rule, ImplementationParams>({ submitter, spaceId, userId }: {
    submitter: Form.BoundSubmitters<ChatSpaceSubmitters<EntryRule, ImplementationParams>['addMembers']>,
    spaceId: number,
    userId: number,
}) {
    return <Form.Form
        submitter={submitter}
        params={{ spaceId }}
        defaultValues={{ userIds: [userId] }}
        className="w-auto!"
        submitText="Legg til"
        submitColor="neutral"
        refreshOnSuccess
        props={{ readPage: null }}
    />
}
