'use client'
import { Form } from '@/components/Form/Declared/Form'
import { omegaquoteCapabilities } from '@/capabilities/omegaquotes/capabilities'

export const CreateQuoteSubmitter = Form.NewSubmitter({
    capability: omegaquoteCapabilities.create,
}, ({ Field }) => <>
    <Field
        kind="text"
        name="quote"
        label="Omegaquote"
        placeholder="Omegaquote"
        className="h-[100px] max-h-[300px]"
    />
    <Field kind="string" name="author" label="Sagt av" className="
        w-full max-w-full
        [&_input]:w-full
    "/>
</>)
