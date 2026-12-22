'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { cmsLinkContract } from '@/cms/links/contract'

/** The link's form, in the pop-up of the pencil drawn over the link in edit mode. */
export const UpdateLinkSubmitter = Submitter.fromContract({ entry: cmsLinkContract.update }, ({ Field }) => <>
    <Field kind="string" name="text" label="Tekst" />
    <Field kind="string" name="url" label="URL" />
</>)
