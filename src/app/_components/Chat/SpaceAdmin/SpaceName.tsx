'use client'
import { Form } from '@/components/Form/Declared/Form'
import type { ChatSpaceNameSubmitters } from './SpaceSubSubmitters'
import type { Rule } from '@/services/serviceContract'

/** The form that renames a space, given the submitters of an owner that offers it. */
export default function SpaceName<EntryRule extends Rule, ImplementationParams>({ submitters, space }: {
    submitters: Form.BoundSubmitters<ChatSpaceNameSubmitters<EntryRule, ImplementationParams>>,
    space: { id: number, name: string },
}) {
    return <Form.Form
        submitter={Form.under(submitters, 'update')}
        params={{ spaceId: space.id }}
        defaultValues={{ name: space.name }}
        title="Navn"
        submitText="Lagre"
        refreshOnSuccess
    />
}
