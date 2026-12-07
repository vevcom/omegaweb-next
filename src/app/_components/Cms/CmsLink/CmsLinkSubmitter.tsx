'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { cmsLinkContract } from '@/cms/links/contract'

/** The link's form, in the pop-up of the pencil drawn over the link in edit mode. */
export const UpdateLinkSubSubmitter = Form.SubSubmitter({ subContract: cmsLinkContract.update }, ({ Field }) => <>
    <Field kind="string" name="text" label="Tekst" />
    <Field kind="string" name="url" label="URL" />
</>)
