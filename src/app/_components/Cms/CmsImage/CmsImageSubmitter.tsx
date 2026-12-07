'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { cmsImageContract } from '@/cms/images/contract'

/** The image's form, which saves the image picked in the editor's pop-up. */
export const UpdateImageSubSubmitter = Form.SubSubmitter({ subContract: cmsImageContract.update }, ({ Field }) => (
    <Field kind="hidden" name="imageId" label="Bilde" />
))
