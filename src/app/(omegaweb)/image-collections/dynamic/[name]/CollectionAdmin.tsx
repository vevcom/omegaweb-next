'use client'
import { imageCollectionVisibility } from '@/app/(omegaweb)/image-collections/imageCollectionVisibility'
import { Form } from '@/components/Form/Declared/Form'
import { dynamicImageClientCapabilities } from '@/capabilities/images/dynamic/clientCapabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import {
    SettingsHeaderItemPopUp,
    UploadHeaderItemPopUp,
    VisibilityHeaderItemPopUp,
} from '@/components/HeaderItems/HeaderItemPopUp'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import Button from '@/components/UI/Button'
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
import ProgressBar from '@/components/ProgressBar/ProgressBar'
import { imageBatches } from '@/services/images/subservice/imageBatches'
import { appHref } from '@/lib/sites/href'
import { useState } from 'react'
import type { AppHref } from '@/lib/sites/href'
import type { ExpandedImageCollection } from '@/services/images/subservice/types'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'
import type { License } from '@/prisma-generated-pn-types'

type Licenses = Pick<License, 'id' | 'name'>[]

const UpdateImageCollectionSubmitter = Submitter.fromCapability({
    capability: dynamicImageCapabilities.imageCollection.updateCollection,
    // The page is addressed by the collection's name, so a renamed collection is found under its new one.
    navigateOnSuccess: (saved, { collectionsHref, name }: { collectionsHref: AppHref, name: string }, collection) => (
        collection.name === name ? null : appHref(`${collectionsHref}/dynamic/${encodeURIComponent(collection.name)}`)
    ),
}, ({ Field }) => <>
    <Field kind="string" name="collectionName" label="Navn" />
    <Field kind="string" name="collectionDescription" label="Beskrivelse" />
</>)

const DestroyImageCollectionSubmitter = Submitter.fromCapability({
    capability: dynamicImageCapabilities.imageCollection.destroyCollection,
    navigateOnSuccess: (saved, collectionsHref: AppHref) => collectionsHref,
})

const UploadImageSubmitter = Submitter.fromCapability({
    capability: dynamicImageCapabilities.imageCollection.uploadImage,
}, ({ Field, Step }) => ({ licenses, afterSave }: { licenses: Licenses, afterSave: () => void }) => <>
    <Step afterSave={afterSave} />
    <Field kind="string" name="imageName" label="Navn" />
    <Field kind="string" name="imageAlt" label="Alternativ tekst" />
    <Field kind="string" name="imageCredit" label="Kreditert" />
    <Field kind="select" name="imageLicenseId" label="Lisens" options={licenseOptions(licenses)} />
    <Field kind="file" name="imageFile" label="Fil" />
</>)

const UploadManyImagesSubmitter = Submitter.fromCapability({
    capability: dynamicImageCapabilities.imageCollection.uploadManyImages,
    inParts: { name: 'imageFiles', partsOf: imageBatches },
}, ({ Field, Step, Progress }) => ({ licenses, afterSave }: { licenses: Licenses, afterSave: () => void }) => <>
    <Step afterSave={afterSave} />
    <Field kind="files" name="imageFiles" label="Last opp" />
    <Field kind="string" name="imageCredit" label="Kreditering" />
    <Field kind="select" name="imageLicenseId" label="Lisens" options={licenseOptions(licenses)} />
    <Field kind="boolean" slider name="useFileName" label="Bruk filnavn som navn" />
    <Progress>{({ sent, of }) => <ProgressBar progress={sent / of} />}</Progress>
</>)

type PropTypes = {
    collection: ExpandedImageCollection,
    doubleLevelVisibility: DoubleLevelVisibilityMatrix,
    licenses: Licenses,
    refreshImages: () => void,
}

const itemsClass = 'flex flex-row items-center gap-2'

export default function CollectionAdmin({ collection, doubleLevelVisibility, licenses, refreshImages }: PropTypes) {
    const { id: collectionId } = collection
    const authorizerData = { visibility: doubleLevelVisibility }
    const upload = Submitter.bind(UploadImageSubmitter, { authorizerData })
    const uploadMany = Submitter.bind(UploadManyImagesSubmitter, { authorizerData })
    const update = Submitter.bind(UpdateImageCollectionSubmitter, { authorizerData })
    const destroy = Submitter.bind(DestroyImageCollectionSubmitter, { authorizerData })
    const [uploadOption, setUploadOption] = useState<'MANY' | 'ONE'>('MANY')

    const uploadAndEdit = <>
        {/* One image and many are uploaded by one rule, the admin level, so the single upload's gate shows both. */}
        <Form.Allowed submitter={upload}>
            <UploadHeaderItemPopUp popUpKey="UploadImages">
                <div className="
                    flex flex-col gap-4 w-[min(50vw,560px)] max-w-full
                    max-mobile:w-full
                ">
                    {
                        uploadOption === 'MANY' ? (
                            <Form.Form
                                submitter={Submitter.bind(uploadMany, { params: { collectionId } })}
                                className="
                                    w-full
                                    [&_button[type=submit]]:w-[calc(19*var(--gap))] [&_button[type=submit]]:ml-0
                                    [&_label]:block [&_label]:w-full
                                "
                                title="Last opp bilder"
                                submitText="Last opp"
                                closePopUpOnSuccess="UploadImages"
                                defaultValues={{ imageLicenseId: null }}
                                props={{ licenses, afterSave: refreshImages }}
                            />
                        ) : (
                            <Form.Form
                                submitter={Submitter.bind(upload, { params: { collectionId } })}
                                title="Last opp bilde"
                                submitText="Last opp"
                                closePopUpOnSuccess="UploadImages"
                                defaultValues={{ imageLicenseId: null }}
                                props={{ licenses, afterSave: refreshImages }}
                            />
                        )
                    }
                    <Button
                        className="self-start m-0!"
                        onClick={() => setUploadOption(uploadOption === 'MANY' ? 'ONE' : 'MANY')}
                        color="neutral"
                    >
                        {uploadOption === 'MANY' ? 'Last opp ett bilde' : 'Last opp mange'}
                    </Button>
                </div>
            </UploadHeaderItemPopUp>
        </Form.Allowed>
        <Form.Allowed anyOf={[update, destroy]}>
            {/* The settings variant defaults to a smaller button than the other two, so it is
              * matched to them explicitly. */}
            <SettingsHeaderItemPopUp scale={40} popUpKey="Edit">
                <Form.Form
                    submitter={Submitter.bind(update, { params: { collectionId } })}
                    navigateWith={{ collectionsHref: appHref('/image-collections'), name: collection.name }}
                    defaultValues={{
                        collectionName: collection.name,
                        collectionDescription: collection.description || '',
                    }}
                    refreshOnSuccess
                    title="Rediger samling"
                    submitText="Oppdater"
                    closePopUpOnSuccess="Edit"
                />
                <Form.Form
                    submitter={Submitter.bind(destroy, { params: { collectionId } })}
                    navigateWith={appHref('/image-collections')}
                    submitText="Slett samling"
                    submitColor="error"
                    confirmation={{
                        confirm: true,
                        text:
                            'Er du sikker på at du vil slette samlingen? ' +
                            'Dette sletter også alle bildene i samlingen.'
                    }}
                />
            </SettingsHeaderItemPopUp>
        </Form.Allowed>
    </>
    // An empty element in the page's header would still take the header's margin.
    const uploadAndEditAlone = (
        <Form.Allowed anyOf={[upload, update, destroy]}>
            <div className={itemsClass}>{uploadAndEdit}</div>
        </Form.Allowed>
    )

    const visibility = ClientCapabilities.bind(ClientCapabilities.under(dynamicImageClientCapabilities, 'visibility'), {
        implementationParams: { collectionId },
        authorizerData: {
            readDoubleLevelMatrix: authorizerData,
            updateRegularLevel: authorizerData,
            updateAdminLevel: authorizerData,
        },
    })

    return (
        <imageCollectionVisibility.Allowed capabilities={visibility} fallback={uploadAndEditAlone}>
            <div className={itemsClass}>
                {uploadAndEdit}
                <VisibilityHeaderItemPopUp popUpKey="Visibility">
                    <div className="flex flex-col gap-4">
                        <imageCollectionVisibility.Forms
                            capabilities={visibility}
                            doubleLevelVisibility={doubleLevelVisibility}
                            visibilityIds={{
                                regular: collection.visibilityRegularId,
                                admin: collection.visibilityAdminId,
                            }}
                        />
                    </div>
                </VisibilityHeaderItemPopUp>
            </div>
        </imageCollectionVisibility.Allowed>
    )
}
