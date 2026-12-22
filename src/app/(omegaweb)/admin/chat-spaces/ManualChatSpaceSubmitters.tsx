'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'

export const CreateManualChatSpaceSubmitter = Submitter.fromCapability(
    { capability: manualChatSpaceCapabilities.create },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)
