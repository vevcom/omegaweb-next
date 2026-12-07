'use client'
import { SpaceNameSubSubmitter } from './SpaceSubSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'

/** The form that renames a space, given the capabilities of an owner that offers it. */
export default function SpaceName({ capabilities, space }: {
    capabilities: Form.BoundCapabilities<typeof chatSpaceNameContract>,
    space: { id: number, name: string },
}) {
    const submitter = Form.implement(SpaceNameSubSubmitter, Form.under(capabilities, 'update'))
    return <Form.Form
        submitter={Form.bind(submitter, { params: { spaceId: space.id } })}
        defaultValues={{ name: space.name }}
        title="Navn"
        submitText="Lagre"
        refreshOnSuccess
    />
}
