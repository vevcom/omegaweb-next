'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const DisconnectStudentCardSubmitter = Submitter.fromCapability({
    capability: userCapabilities.disconnectStudentCard,
})
