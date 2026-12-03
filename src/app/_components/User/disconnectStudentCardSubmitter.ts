'use client'
import { Form } from '@/components/Form/Declared/Form'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const { Submitter: DisconnectStudentCardSubmitter } = Form.Submitter({
    capability: userCapabilities.disconnectStudentCard,
})
