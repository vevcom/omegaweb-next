'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const ConnectStudentCardSubmitter = Submitter.fromCapability({
    capability: userCapabilities.connectStudentCard,
}, ({ Field }) => <Field kind="hidden" name="studentCard" label="Studentkort" />)
