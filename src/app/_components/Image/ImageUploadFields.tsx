'use client'
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
import type { License } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

/** The fields of a form that uploads one image, which every owner's operation takes by the same names. */
export default function ImageUploadFields({ members: { Field }, licenses }: ImageUploadFieldsProps) {
    return <>
        <Field kind="string" name="imageName" label="Navn" />
        <Field kind="string" name="imageAlt" label="Alternativ tekst" />
        <Field kind="string" name="imageCredit" label="Kreditert" />
        <Field kind="select" name="imageLicenseId" label="Lisens" options={licenseOptions(licenses)} />
        <Field kind="file" name="imageFile" label="Fil" />
    </>
}

type ImageUploadFieldsProps = {
    members: ImageUploadMembers,
    licenses: Pick<License, 'id' | 'name'>[],
}

// Written out by use, since the `Field` of any form fits one typed by a contract's entry, also without these names.
type ImageUploadMembers = {
    Field: & ((props: { kind: 'string', name: 'imageName' | 'imageAlt' | 'imageCredit', label: string }) => ReactNode)
        & ((props: { kind: 'select', name: 'imageLicenseId', label: string, options: LicenseOptions }) => ReactNode)
        & ((props: { kind: 'file', name: 'imageFile', label: string }) => ReactNode),
}

type LicenseOptions = ReturnType<typeof licenseOptions>
