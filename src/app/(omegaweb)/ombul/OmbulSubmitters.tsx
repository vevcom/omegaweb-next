'use client'
import OmbulCover from './OmbulCover'
import { ombulRoutes } from '@/app/(omegaweb)/ombul/routes'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import ImageUploadFields from '@/components/Image/ImageUploadFields'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'

export const CreateOmbulSubmitter = Submitter.fromCapability({
    capability: ombulCapabilities.create,
    navigateOnSuccess: (saved, navigateWith, ombul) => ombulRoutes.ombul(ombul).href,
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
        <Form.SubmitButton.Styled>Lag ombul</Form.SubmitButton.Styled>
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
    navigateOnSuccess: (saved, navigateWith, ombul) => ombulRoutes.ombul(ombul).href,
}, ({ Field, Values }) => <>
    <Field kind="inPlaceText" name="name" label="Navn" as="h1" />
    <Values of={['name']}>{([name]) => (
        <Values of={['name']} saved>{([saved]) => name !== saved && (
            <Form.SubmitButton.Styled>Endre</Form.SubmitButton.Styled>
        )}</Values>
    )}</Values>
</>)

export const UpdateOmbulSubmitter = Submitter.fromCapability({
    capability: ombulCapabilities.update,
    navigateOnSuccess: (saved, navigateWith, ombul) => ombulRoutes.ombul(ombul).href,
}, ({ Field }) => <>
    <Field kind="number" name="year" label="År" required />
    <Field kind="number" name="issueNumber" label="Nummer" />
    <Field kind="text" name="description" label="Beskrivelse" />
</>)

export const UpdateOmbulFileSubmitter = Submitter.fromCapability({
    capability: ombulCapabilities.updateFile,
    navigateOnSuccess: (saved, navigateWith, ombul) => ombulRoutes.ombul(ombul).href,
}, ({ Field }) => <Field kind="file" name="ombulFile" label="Ombul-fil" />)

export const UpdateOmbulCoverImageSubmitter = Submitter.fromCapability({
    capability: ombulCapabilities.updateCoverImage,
}, members => <ImageUploadFields members={members} />)

export const DestroyOmbulSubmitter = Submitter.fromCapability({
    capability: ombulCapabilities.destroy,
    navigateOnSuccess: () => ombulRoutes.list.href,
})
