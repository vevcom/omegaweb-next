'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { bulshitCapabilities } from '@/capabilities/bulshit/capabilities'
import { bulshitOpening } from '@/services/bulshit/constants'

export const CreateBulshitSubmitter = Submitter.fromCapability({
    capability: bulshitCapabilities.create,
}, ({ Field }) => (
    <Field
        kind="text"
        name="quote"
        label={`${bulshitOpening} …`}
        placeholder="Bulshit"
        className="h-[100px] max-h-[300px]"
    />
))
