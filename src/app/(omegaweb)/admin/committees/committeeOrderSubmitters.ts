'use client'
import { Form } from '@/components/Form/Declared/Form'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'

export const {
    Submitter: ReorderCommitteesSubmitter,
    Field: ReorderCommitteesField,
    Allowed: ReorderCommitteesAllowed,
} = Form.Submitter({
    capability: committeeCapabilities.reorder,
    revertToDefaultsOnError: true,
})
