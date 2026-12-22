'use client'
import OmbulCover from './OmbulCover'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'
import { formatVevenUri } from '@/lib/urlEncoding'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'
import type { License } from '@/prisma-generated-pn-types'

export const CreateOmbulSubmitter = Submitter.fromCapability({
    capability: ombulCapabilities.create,
    navigateOnSuccess: (saved, ombulsHref: AppHref, ombul) => ombulHref(ombulsHref, ombul),
}, ({ Field, Values }) => <>
    <h1 className="col-[1/3] row-[1/2]">Lag ny ombul</h1>
    <div className="
        col-[1/2] min-w-[30vw]
        [&_textarea]:min-h-[100px]
    ">
        <Field kind="string" name="name" label="Navn" />
        <Field kind="text" name="description" label="Beskrivelse" />
        <Field kind="number" name="year" label="År" />
        <Field kind="number" name="issueNumber" label="Nummer" />
        <Field kind="file" name="ombulFile" label="Ombul-fil" />
        <Field kind="file" name="ombulCoverImage" label="Forsidebilde" />
        <Form.SubmitButton>Lag ombul</Form.SubmitButton>
    </div>
    <div className="
        col-[2/3] ml-4 w-[70%] h-[70%] min-w-[20vw] max-w-[30vw]
        max-mobile:hidden
        [&_img]:w-[70%]! [&_img]:h-full [&_img]:object-contain! [&_img]:mb-2
    ">
        <Values of={['ombulCoverImage', 'name', 'year', 'issueNumber', 'description']}>
            {([coverImage, name, year, issueNumber, description]) => (
                <OmbulCover ombul={null} preview={{
                    pImage: coverImage ?? new File([], 'cover'),
                    pName: name ?? '',
                    pYear: year?.toString() ?? '',
                    pIssueNumber: issueNumber?.toString() ?? '',
                    pDescription: description ?? '',
                }} />
            )}
        </Values>
    </div>
</>)

/** The ombul's name, edited in place, with its button shown while the name typed differs from the name saved. */
export const UpdateOmbulNameSubmitter = Submitter.fromCapability({
    capability: ombulCapabilities.update,
    navigateOnSuccess: (saved, ombulsHref: AppHref, ombul) => ombulHref(ombulsHref, ombul),
}, ({ Field, Values }) => <>
    <Field kind="inPlaceText" name="name" label="Navn" as="h1" />
    <Values of={['name']}>{([name]) => (
        <Values of={['name']} saved>{([saved]) => name !== saved && (
            <Form.SubmitButton>Endre</Form.SubmitButton>
        )}</Values>
    )}</Values>
</>)

export const UpdateOmbulSubmitter = Submitter.fromCapability({
    capability: ombulCapabilities.update,
    navigateOnSuccess: (saved, ombulsHref: AppHref, ombul) => ombulHref(ombulsHref, ombul),
}, ({ Field }) => <>
    <Field kind="number" name="year" label="År" required />
    <Field kind="number" name="issueNumber" label="Nummer" />
    <Field kind="text" name="description" label="Beskrivelse" />
</>)

export const UpdateOmbulFileSubmitter = Submitter.fromCapability({
    capability: ombulCapabilities.updateFile,
    navigateOnSuccess: (saved, ombulsHref: AppHref, ombul) => ombulHref(ombulsHref, ombul),
}, ({ Field }) => <Field kind="file" name="ombulFile" label="Ombul-fil" />)

export const UpdateOmbulCoverImageSubmitter = Submitter.fromCapability({
    capability: ombulCapabilities.updateCoverImage,
}, ({ Field }) => ({ licenses }: { licenses: Pick<License, 'id' | 'name'>[] }) => <>
    <Field kind="string" name="imageName" label="Navn" />
    <Field kind="string" name="imageAlt" label="Alternativ tekst" />
    <Field kind="string" name="imageCredit" label="Kreditert" />
    <Field kind="select" name="imageLicenseId" label="Lisens" options={licenseOptions(licenses)} />
    <Field kind="file" name="imageFile" label="Fil" />
</>)

export const DestroyOmbulSubmitter = Submitter.fromCapability({
    capability: ombulCapabilities.destroy,
    navigateOnSuccess: (saved, ombulsHref: AppHref) => ombulsHref,
})

function ombulHref(ombulsHref: AppHref, ombul: { year: number, name: string, id: number }) {
    return appHref(`${ombulsHref}/${ombul.year}/${formatVevenUri(ombul.name, ombul.id)}`)
}
