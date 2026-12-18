'use client'
import { Form } from '@/components/Form/Declared/Form'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'

export const { Submitter: CreateCommitteeSubmitter, Field: CreateCommitteeField } = Form.Submitter({
    capability: committeeCapabilities.create,
})
