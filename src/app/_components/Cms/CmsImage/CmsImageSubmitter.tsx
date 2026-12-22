'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { cmsImageContract } from '@/cms/images/contract'

/** The image's form, which saves the image picked in the editor's pop-up. */
export const UpdateImageSubmitter = Submitter.fromContract({ entry: cmsImageContract.update }, ({ Field }) => (
    <Field kind="hidden" name="imageId" label="Bilde" />
))
