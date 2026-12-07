'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'

export const CreateManualChatSpaceSubmitter = Form.Submitter(
    { capability: manualChatSpaceCapabilities.create },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)
