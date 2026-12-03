'use client'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: LinkOwUserSubmitter,
    Field: LinkOwUserField,
    Result: LinkOwUserResult,
} = Form.Submitter({ capability: authCapabilities.sendLinkFeideAccountEmail })
