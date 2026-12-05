'use client'
import { Form } from '@/components/Form/Declared/Form'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'

export const CreateManualChatSpaceSubmitter = Form.NewSubmitter(
    { capability: manualChatSpaceCapabilities.create },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)
