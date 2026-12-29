'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import ImageUploadFields from '@/components/Image/ImageUploadFields'
import { flairCapabilities } from '@/capabilities/flairs/capabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'

export const CreateFlairSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="colour" name="color" label="Farge" />
    <Field kind="file" name="imageFile" label="Bilde" />
    <Field kind="string" name="imageAlt" label="Alternativ tekst for bilde" />
    <Field kind="string" name="imageCredit" label="Kreditert" />
    <Field kind="license" name="imageLicenseId" label="Lisens" />
</>)

export const UpdateFlairSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="colour" name="color" label="Farge" />
</>)

export const UpdateFlairImageSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.updateImage,
}, members => <ImageUploadFields members={members} />)

export const DestroyFlairSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.destroy,
    navigateOnSuccess: () => adminRoutes.flairs.href,
})

export const AssignFlairSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.assignToUser,
})

export const UnAssignFlairSubmitter = Submitter.fromCapability({
    capability: flairCapabilities.unAssignToUser,
})
