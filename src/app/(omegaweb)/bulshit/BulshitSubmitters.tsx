'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { bulshitCapabilities } from '@/capabilities/bulshit/capabilities'

export const CreateBulshitSubmitter = Form.Submitter({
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
