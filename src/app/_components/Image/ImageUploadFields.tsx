'use client'
import { texts } from './texts'
import type { LanguageText } from '@/lib/languages'
import type { ReactNode } from 'react'

/** The fields of a form that uploads one image, which every owner's operation takes by the same names. */
export default function ImageUploadFields({ members: { Field } }: ImageUploadFieldsProps) {
    return <>
        <Field kind="string" name="imageName" label={texts.name} />
        <Field kind="string" name="imageAlt" label={texts.alt} />
        <Field kind="string" name="imageCredit" label={texts.credit} />
        <Field kind="license" name="imageLicenseId" label={texts.license} />
        <Field kind="file" name="imageFile" label={texts.file} />
    </>
}

type ImageUploadFieldsProps = { members: ImageUploadMembers }

// Written out by use, since the `Field` of any form fits one typed by a contract's entry, also without these names.
type ImageUploadMembers = {
    Field: & ((props: { kind: 'string', name: 'imageName' | 'imageAlt' | 'imageCredit', label: LanguageText }) => ReactNode)
        & ((props: { kind: 'license', name: 'imageLicenseId', label: LanguageText }) => ReactNode)
        & ((props: { kind: 'file', name: 'imageFile', label: LanguageText }) => ReactNode),
}
