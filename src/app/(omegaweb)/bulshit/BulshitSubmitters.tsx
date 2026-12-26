'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { bulshitCapabilities } from '@/capabilities/bulshit/capabilities'

export const CreateBulshitSubmitter = Submitter.fromCapability({
    capability: bulshitCapabilities.create,
}, ({ Field }) => (
    <Field
        kind="text"
        name="quote"
        label="Bulshit"
        placeholder="Bulshit"
        className="h-[100px] max-h-[300px]"
    />
))
