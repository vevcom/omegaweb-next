'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import ImageUploadFields from '@/components/Image/ImageUploadFields'
import { promoCapabilities } from '@/capabilities/promo/capabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'

export const CreatePromoSubmitter = Submitter.fromCapability({
    capability: promoCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="title" label="Tittel" />
    <Field kind="text" name="text" label="Tekst" />
    <Field kind="string" name="link" label="Lenke" />
    <Field kind="date" name="startDate" label="Fra" includeTime />
    <Field kind="date" name="endDate" label="Til" includeTime />
    <Field kind="file" name="imageFile" label="Bakgrunnsbilde" />
    <Field kind="string" name="imageAlt" label="Alternativ tekst for bilde" />
    <Field kind="string" name="imageCredit" label="Kreditert" />
    <Field kind="license" name="imageLicenseId" label="Lisens" />
</>)

export const UpdatePromoSubmitter = Submitter.fromCapability({
    capability: promoCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="title" label="Tittel" />
    <Field kind="text" name="text" label="Tekst" />
    <Field kind="string" name="link" label="Lenke" />
    <Field kind="date" name="startDate" label="Fra" includeTime />
    <Field kind="date" name="endDate" label="Til" includeTime />
</>)

export const UpdatePromoImageSubmitter = Submitter.fromCapability({
    capability: promoCapabilities.updateImage,
}, members => <ImageUploadFields members={members} />)

export const DestroyPromoSubmitter = Submitter.fromCapability({
    capability: promoCapabilities.destroy,
    navigateOnSuccess: () => adminRoutes.promos.href,
})
