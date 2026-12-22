'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { omegaquoteCapabilities } from '@/capabilities/omegaquotes/capabilities'

export const CreateQuoteSubmitter = Submitter.fromCapability({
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
