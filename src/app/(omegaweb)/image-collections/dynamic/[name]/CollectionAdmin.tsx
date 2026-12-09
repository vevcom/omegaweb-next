'use client'
import CollectionAdminUpload from './CollectionAdminUpload'
import { imageCollectionVisibility } from '@/app/(omegaweb)/image-collections/imageCollectionVisibility'
import { Form as DeclaredForm } from '@/components/Form/Declared/Form'
import Form from '@/components/Form/Form'
import TextInput from '@/components/UI/TextInput'
import ImageUploader from '@/components/Image/ImageUploader'
import {
    SettingsHeaderItemPopUp,
    UploadHeaderItemPopUp,
    VisibilityHeaderItemPopUp,
} from '@/components/HeaderItems/HeaderItemPopUp'
import useAuthorizer from '@/hooks/useAuthorizer'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import Button from '@/components/UI/Button'
import { configureAction } from '@/services/configureAction'
import {
    updateDynamicImageCollectionAction,
    destroyDynamicImageCollectionAction,
    uploadImageToDynamicCollectionAction,
} from '@/capabilities/images/dynamic/actions'
import useSiteRouter from '@/hooks/useSiteRouter'
import { appHref } from '@/lib/sites/href'
import { useState } from 'react'
import type { ExpandedImageCollection } from '@/services/images/subservice/types'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'

type PropTypes = {
    collection: ExpandedImageCollection,
    doubleLevelVisibility: DoubleLevelVisibilityMatrix,
    refreshImages: () => void,
}

const itemsClass = 'flex flex-row items-center gap-2'

export default function CollectionAdmin({ collection, doubleLevelVisibility, refreshImages }: PropTypes) {
    const { id: collectionId } = collection
    const router = useSiteRouter()
    const authorizerData = { visibility: doubleLevelVisibility }
    const { imageCollection } = dynamicImageCapabilities

    const canUploadOne = useAuthorizer({ capability: imageCollection.uploadImage, authorizerData }).authorized
    const canUploadMany = useAuthorizer({ capability: imageCollection.uploadManyImages, authorizerData }).authorized
    const canUpdateCollection = useAuthorizer({ capability: imageCollection.updateCollection, authorizerData }).authorized
    const canDestroyCollection = useAuthorizer({ capability: imageCollection.destroyCollection, authorizerData }).authorized

    const [chosenUploadOption, setUploadOption] = useState<'MANY' | 'ONE' | null>(null)
    const uploadOption = chosenUploadOption ?? (canUploadMany ? 'MANY' : 'ONE')

    const canUpload = canUploadOne || canUploadMany
    const canOpenEditPopUp = canUpdateCollection || canDestroyCollection

    const uploadAndEdit = <>
        {
            canUpload && (
                <UploadHeaderItemPopUp popUpKey="UploadImages">
                    <div className="
                        flex flex-col gap-4 w-[min(50vw,560px)] max-w-full
                        max-mobile:w-full
                    ">
                        {
                            uploadOption === 'MANY' ? canUploadMany && (
                                <CollectionAdminUpload
                                    collectionId={collectionId}
                                    refreshImages={refreshImages}
                                />
                            ) : canUploadOne && (
                                <ImageUploader
                                    title="Last opp bilde"
                                    successCallback={refreshImages}
                                    closePopUpOnSuccess="UploadImages"
                                    uploadImageAction={configureAction(
                                        uploadImageToDynamicCollectionAction,
                                        { params: { collectionId } }
                                    )}
                                />
                            )
                        }
                        {
                            canUploadOne && canUploadMany && (
                                <Button
                                    className="self-start m-0!"
                                    onClick={() =>
                                        setUploadOption(uploadOption === 'MANY' ? 'ONE' : 'MANY')}
                                    color="neutral"
                                >
                                    {uploadOption === 'MANY' ? 'Last opp ett bilde' : 'Last opp mange'}
                                </Button>
                            )
                        }
                    </div>
                </UploadHeaderItemPopUp>
            )
        }
        {
            // The settings variant defaults to a smaller button than the other two, so it is
            // matched to them explicitly.
            canOpenEditPopUp && (
                <SettingsHeaderItemPopUp scale={40} popUpKey="Edit">
                    {
                        canUpdateCollection && (
                            <Form
                                refreshOnSuccess
                                title="Rediger samling"
                                submitText="Oppdater"
                                closePopUpOnSuccess="Edit"
                                action={configureAction(
                                    updateDynamicImageCollectionAction,
                                    { params: { collectionId } }
                                )}
                            >
                                <TextInput
                                    defaultValue={collection.name}
                                    color="base"
                                    label="Navn"
                                    name="collectionName"
                                />
                                <TextInput
                                    defaultValue={collection.description || ''}
                                    color="base"
                                    label="Beskrivelse"
                                    name="collectionDescription"
                                />
                            </Form>
                        )
                    }
                    {
                        canDestroyCollection && (
                            <Form
                                submitText="Slett samling"
                                successCallback={() => router.push(appHref('/image-collections'))}
                                action={configureAction(
                                    destroyDynamicImageCollectionAction,
                                    { params: { collectionId } }
                                )}
                                submitColor="error"
                                confirmation={{
                                    confirm: true,
                                    text:
                                        'Er du sikker på at du vil slette samlingen? ' +
                                        'Dette sletter også alle bildene i samlingen.'
                                }}
                            />
                        )
                    }
                </SettingsHeaderItemPopUp>
            )
        }
    </>
    // An empty element in the page's header would still take the header's margin.
    const uploadAndEditAlone = (canUpload || canOpenEditPopUp) && (
        <div className={itemsClass}>{uploadAndEdit}</div>
    )

    const visibility = DeclaredForm.bind(dynamicImageCapabilities.visibility, {
        implementationParams: { collectionId },
        authorizerData: {
            readDoubleLevelMatrix: { visibility: doubleLevelVisibility },
            updateRegularLevel: { visibility: doubleLevelVisibility },
            updateAdminLevel: { visibility: doubleLevelVisibility },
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
