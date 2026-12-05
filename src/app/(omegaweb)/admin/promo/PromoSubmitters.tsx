'use client'
import { Form } from '@/components/Form/Declared/Form'
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
import { promoCapabilities } from '@/capabilities/promo/capabilities'
import type { AppHref } from '@/lib/sites/href'
import type { License } from '@/prisma-generated-pn-types'

type Licenses = { licenses: Pick<License, 'id' | 'name'>[] }

export const CreatePromoSubmitter = Form.NewSubmitter({
    capability: promoCapabilities.create,
}, ({ Field }) => ({ licenses }: Licenses) => <>
    <Field kind="string" name="title" label="Tittel" />
    <Field kind="text" name="text" label="Tekst" />
    <Field kind="string" name="link" label="Lenke" />
    <Field kind="date" name="startDate" label="Fra" includeTime />
    <Field kind="date" name="endDate" label="Til" includeTime />
    <Field kind="file" name="imageFile" label="Bakgrunnsbilde" />
    <Field kind="string" name="imageAlt" label="Alternativ tekst for bilde" />
    <Field kind="string" name="imageCredit" label="Kreditert" />
    <Field kind="select" name="imageLicenseId" label="Lisens" options={licenseOptions(licenses)} />
</>)

export const UpdatePromoSubmitter = Form.NewSubmitter({
    capability: promoCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="title" label="Tittel" />
    <Field kind="text" name="text" label="Tekst" />
    <Field kind="string" name="link" label="Lenke" />
    <Field kind="date" name="startDate" label="Fra" includeTime />
    <Field kind="date" name="endDate" label="Til" includeTime />
</>)

export const UpdatePromoImageSubmitter = Form.NewSubmitter({
    capability: promoCapabilities.updateImage,
}, ({ Field }) => ({ licenses }: Licenses) => <>
    <Field kind="string" name="imageName" label="Navn" />
    <Field kind="string" name="imageAlt" label="Alternativ tekst" />
    <Field kind="string" name="imageCredit" label="Kreditert" />
    <Field kind="select" name="imageLicenseId" label="Lisens" options={licenseOptions(licenses)} />
    <Field kind="file" name="imageFile" label="Fil" />
</>)

export const DestroyPromoSubmitter = Form.NewSubmitter({
    capability: promoCapabilities.destroy,
    navigateOnSuccess: (saved, promosHref: AppHref) => promosHref,
})
