'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cmsImageContract } from '@/cms/images/contract'

/** The image editor's form, which an owner's submitter made with `ImageSubSubmitter.implement` around the image saves. */
export const { Submitter: ImageSubSubmitter, Field: ImageField } = Form.SubSubmitter({
    subContract: cmsImageContract.update,
})
