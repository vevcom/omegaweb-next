'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cmsImageContract } from '@/cms/images/contract'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'

/** The image's form, which saves the image picked in the editor's pop-up. */
const UpdateImageSubSubmitter = Form.NewSubSubmitter({ subContract: cmsImageContract.update }, ({ Field }) => (
    <Field kind="hidden" name="imageId" label="Bilde" />
))

/** An owner's submitter of a cms image, from the capability of its implementation of the image's update. */
export function implementCmsImageSubmitter<EntryRule extends Rule, ImplementationParams = never>(
    capability: ImplementedCapability<typeof cmsImageContract.update, EntryRule, ImplementationParams>,
): CmsImageSubmitter<EntryRule, ImplementationParams> {
    const update = UpdateImageSubSubmitter.implement(capability)
    return update
}

export type CmsImageSubmitter<EntryRule extends Rule, ImplementationParams> =
    Form.ImplementedSubmitter<typeof cmsImageContract.update, EntryRule, ImplementationParams>
