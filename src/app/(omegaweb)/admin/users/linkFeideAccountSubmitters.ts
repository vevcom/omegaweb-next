'use client'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: LinkFeideAccountSubmitter,
    Field: LinkFeideAccountField,
    Result: LinkFeideAccountResult,
} = Form.Submitter({ capability: authCapabilities.adminLinkFeideAccount })
