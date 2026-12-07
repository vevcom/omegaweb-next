'use client'
import { AddMembersSubSubmitter, RemoveMembersSubSubmitter } from './SpaceSubSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'

/** Takes one member out of the space, and so out of its rooms. */
export function RemoveMember({ capability, spaceId, userId, name }: {
    capability: Form.BoundCapability<typeof chatSpaceContract.removeMembers>,
    spaceId: number,
    userId: number,
    name: string,
}) {
    const submitter = Form.implement(RemoveMembersSubSubmitter, capability)
    return <Form.Form
        submitter={Form.bind(submitter, { params: { spaceId } })}
        defaultValues={{ userIds: [userId] }}
        className="w-auto!"
        submitText="Fjern"
        submitColor="error"
        refreshOnSuccess
        confirmation={{ confirm: true, text: `Fjerne ${name} fra chatområdet og rommene i det?` }}
    />
}

/** Adds one user to the space. */
export function AddMember({ capability, spaceId, userId }: {
    capability: Form.BoundCapability<typeof chatSpaceContract.addMembers>,
    spaceId: number,
    userId: number,
}) {
    const submitter = Form.implement(AddMembersSubSubmitter, capability)
    return <Form.Form
        submitter={Form.bind(submitter, { params: { spaceId } })}
        defaultValues={{ userIds: [userId] }}
        className="w-auto!"
        submitText="Legg til"
        submitColor="neutral"
        refreshOnSuccess
        props={{ readPage: null }}
    />
}
