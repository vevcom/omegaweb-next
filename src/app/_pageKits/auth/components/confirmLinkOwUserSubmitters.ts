'use client'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: ConfirmLinkOwUserSubmitter,
    Result: ConfirmLinkOwUserResult,
} = Form.Submitter({ capability: authCapabilities.linkFeideAccount })
