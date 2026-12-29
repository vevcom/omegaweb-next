'use client'
import { SpaceNameSubmitter } from './SpaceSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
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
        title={texts.name}
        submitText={texts.save}
        refreshOnSuccess
    />
}
