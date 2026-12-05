'use client'
import { Form } from '@/components/Form/Declared/Form'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const ConnectStudentCardSubmitter = Form.NewSubmitter({
    capability: userCapabilities.connectStudentCard,
}, ({ Field }) => <Field kind="hidden" name="studentCard" label="Studentkort" />)
