'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cmsLinkContract } from '@/cms/links/contract'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'

/** The link's form, in the pop-up of the pencil drawn over the link in edit mode. */
const UpdateLinkSubSubmitter = Form.NewSubSubmitter({ subContract: cmsLinkContract.update }, ({ Field }) => <>
    <Field kind="string" name="text" label="Tekst" />
    <Field kind="string" name="url" label="URL" />
</>)

/** An owner's submitter of a link, from the capability of its implementation of the link's update. */
export function implementCmsLinkSubmitter<EntryRule extends Rule, ImplementationParams = never>(
    capability: ImplementedCapability<typeof cmsLinkContract.update, EntryRule, ImplementationParams>,
): CmsLinkSubmitter<EntryRule, ImplementationParams> {
    const update = UpdateLinkSubSubmitter.implement(capability)
    return update
}

export type CmsLinkSubmitter<EntryRule extends Rule, ImplementationParams> =
    Form.ImplementedSubmitter<typeof cmsLinkContract.update, EntryRule, ImplementationParams>
