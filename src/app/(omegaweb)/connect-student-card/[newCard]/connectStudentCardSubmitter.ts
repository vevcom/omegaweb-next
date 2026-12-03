'use client'
import { Form } from '@/components/Form/Declared/Form'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const { Submitter: ConnectStudentCardSubmitter, Field: ConnectStudentCardField } = Form.Submitter({
    capability: userCapabilities.connectStudentCard,
})
