'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const DeleteUserSubmitter = Submitter.fromCapability({ capability: userCapabilities.destroy }, () => null)
