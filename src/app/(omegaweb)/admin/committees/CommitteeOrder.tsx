'use client'
import { ReorderCommitteesSubmitter } from './CommitteeOrderSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

type PropTypes = {
    committees: { id: number, name: string }[],
}

export default function CommitteeOrder({ committees }: PropTypes) {
    return (
        <Form.Form
            submitter={ReorderCommitteesSubmitter}
            autosave
            errorRoom={false}
            refreshOnSuccess
            defaultValues={{ committeeIds: committees.map(committee => committee.id) }}
            props={{ committees }}
        />
    )
}
