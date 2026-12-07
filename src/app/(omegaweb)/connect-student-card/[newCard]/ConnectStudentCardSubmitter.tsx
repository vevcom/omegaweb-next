'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const ConnectStudentCardSubmitter = Form.Submitter({
    capability: userCapabilities.connectStudentCard,
}, ({ Field }) => <Field kind="hidden" name="studentCard" label="Studentkort" />)
