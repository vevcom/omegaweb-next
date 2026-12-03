'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cmsImageContract } from '@/cms/images/contract'

/**
 * The image editor's form, which an owner's submitter made with `ImageSubSubmitter.implement` around the image saves,
 * and the picker the form stands in, which edit mode and the owner's rule show.
 */
export const { Submitter: ImageSubSubmitter, Field: ImageField, Editable: ImageEditable } = Form.SubSubmitter({
    subContract: cmsImageContract.update,
})
