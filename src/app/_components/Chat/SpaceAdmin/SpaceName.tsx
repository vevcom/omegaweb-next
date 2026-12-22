'use client'
import { SpaceNameSubmitter } from './SpaceSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import type { chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'

/** The form that renames a space, given the capabilities of an owner that offers it. */
export default function SpaceName({ capabilities, space }: {
    capabilities: ClientCapabilities.Of<typeof chatSpaceNameContract>,
    space: { id: number, name: string },
}) {
    const submitter = Submitter.setCapability(SpaceNameSubmitter, ClientCapabilities.under(capabilities, 'update'))
    return <Form.Form
        submitter={Submitter.bind(submitter, { params: { spaceId: space.id } })}
        defaultValues={{ name: space.name }}
        title="Navn"
        submitText="Lagre"
        refreshOnSuccess
    />
}
