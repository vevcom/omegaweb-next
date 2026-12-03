'use client'
import { Form } from '@/components/Form/Declared/Form'
import { bulshitCapabilities } from '@/capabilities/bulshit/capabilities'

export const {
    Submitter: CreateBulshitSubmitter,
    Field: CreateBulshitField,
    Allowed: CreateBulshitAllowed,
} = Form.Submitter({
    capability: bulshitCapabilities.create,
})
