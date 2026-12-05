'use client'
import { Form } from '@/components/Form/Declared/Form'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const DisconnectStudentCardSubmitter = Form.NewSubmitter({
    capability: userCapabilities.disconnectStudentCard,
})
