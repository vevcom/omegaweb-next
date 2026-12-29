'use client'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import ImageUploadFields from '@/components/Image/ImageUploadFields'
import { texts as imageTexts } from '@/components/Image/texts'
import { flairCapabilities } from '@/capabilities/flairs/capabilities'
import { appHref } from '@/lib/sites/href'

export const CreateFlairSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label={texts.name} />
    <Field kind="colour" name="color" label={texts.colour} />
    <Field kind="file" name="imageFile" label={texts.image} />
    <Field kind="string" name="imageAlt" label={texts.imageAlt} />
    <Field kind="string" name="imageCredit" label={imageTexts.credit} />
    <Field kind="license" name="imageLicenseId" label={imageTexts.license} />
</>)

export const UpdateFlairSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="name" label={texts.name} />
    <Field kind="colour" name="color" label={texts.colour} />
</>)

export const UpdateFlairImageSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.updateImage,
}, members => <ImageUploadFields members={members} />)

export const DestroyFlairSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.destroy,
    navigateOnSuccess: () => appHref('/admin/flairs'),
})

export const AssignFlairSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.assignToUser,
})

export const UnAssignFlairSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.unAssignToUser,
})
