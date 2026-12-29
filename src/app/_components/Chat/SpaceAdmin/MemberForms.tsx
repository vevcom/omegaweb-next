'use client'
import { AddMembersSubmitter, RemoveMembersSubmitter } from './SpaceSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'

/** Takes one member out of the space, and so out of its rooms. */
export function RemoveMember({ capability, spaceId, userId, name }: {
    capability: ClientCapabilities.Of<typeof chatSpaceContract.removeMembers>,
    spaceId: number,
    userId: number,
    name: string,
}) {
    const submitter = Submitter.setCapability(RemoveMembersSubmitter, capability)
    return <Form.Form
        submitter={Submitter.bind(submitter, { params: { spaceId } })}
        defaultValues={{ userIds: [userId] }}
        className="w-auto!"
        submitText={texts.remove}
        submitColor="error"
        refreshOnSuccess
        confirmation={{ confirm: true, text: `Fjerne ${name} fra chatområdet og rommene i det?` }}
    />
}

/** Adds one user to the space. */
export function AddMember({ capability, spaceId, userId }: {
    capability: ClientCapabilities.Of<typeof chatSpaceContract.addMembers>,
    spaceId: number,
    userId: number,
}) {
    const submitter = Submitter.setCapability(AddMembersSubmitter, capability)
    return <Form.Form
        submitter={Submitter.bind(submitter, { params: { spaceId } })}
        defaultValues={{ userIds: [userId] }}
        className="w-auto!"
        submitText={texts.add}
        submitColor="neutral"
        refreshOnSuccess
        props={{ readPage: null }}
    />
}
