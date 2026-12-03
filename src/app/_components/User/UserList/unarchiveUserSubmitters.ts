'use client'
import { Form } from '@/components/Form/Declared/Form'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const {
    Submitter: UnarchiveUserSubmitter,
    Step: UnarchiveUserStep,
} = Form.Submitter({ capability: userCapabilities.unarchive })
