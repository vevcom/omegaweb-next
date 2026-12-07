'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const DisconnectStudentCardSubmitter = Form.Submitter({
    capability: userCapabilities.disconnectStudentCard,
})
