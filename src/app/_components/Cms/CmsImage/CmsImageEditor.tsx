'use client'
import ChangeImage from './ChangeImage'
import ChangeImageForm from './ChangeImageForm'
import { UpdateImageSubmitter } from './CmsImageSubmitter'
import { Form } from '@/components/Form/Form'
import { dynamicImageClientCapabilities } from '@/capabilities/images/dynamic/clientCapabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import Button from '@/components/UI/Button'
import ButtonLink from '@/components/UI/ButtonLink'
import CollectionCard from '@/components/Image/Collection/CollectionCard'
import ImagePanel from '@/components/Image/ImagePanel/ImagePanel'
import { DynamicImageCollectionPaging } from '@/contexts/paging/DynamicImageCollectionPaging'
import { Paging } from '@/components/Paging/Paging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import { useSpecialImagePanels } from '@/components/Image/ImagePanel/useSpecialImagePanels'
import useAction from '@/hooks/capabilities/useAction'
import { imageCollectionRoutes } from '@/app/(omegaweb)/image-collections/routes'
import { useMemo, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faInfo } from '@fortawesome/free-solid-svg-icons'
import type { ReadPageOfImagesInCollectionAction } from '@/components/Image/ImagePanel/ImagePanel'
import type { ExpandedImageCollection } from '@/services/images/subservice/types'
import type { CmsImage, SpecialCollection } from '@/prisma-generated-pn-types'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { cmsImageContract } from '@/cms/images/contract'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'
import type { ReactNode } from 'react'

const collectionPagingDetails = { showOnlyCollectionsSessionAdministrates: true } as const
const imagePageSize = 30

/**
 * The visibility of a picked collection, which the editor does not know, given to the authorizer as one
 * every viewer passes. The server decides with the visibility it reads, and the collections listed
 * are those the session administrates.
 */
const collectionNotKnownHere: DoubleLevelVisibilityMatrix = {
    regularLevel: { requirements: [] },
    adminLevel: { requirements: [] },
}

/** The special collection of what a cms image belongs to, and the form that uploads an image into it for the cms image. */
export type OwnCollection = {
    special: SpecialCollection,
    uploadForm: ReactNode,
}

type PropTypes = {
    cmsImage: CmsImage & {
        image: ExpandedImage | null
    },
    capability: ClientCapabilities.Of<typeof cmsImageContract.update>,
    /** The special collections the session may look through, which the server reads. */
    specialCollections: ExpandedImageCollection[],
    ownCollection?: OwnCollection,
}

/**
 * A component to edit a cms image, in a pop-up opened from the pencil drawn over the image in edit
 * mode, which the owner's capability of the image saves. If cmsImage.image is null the user is choosing
 * an image for the slot for the first time - no collection is pre-selected until they pick one.
 * @param cmsImage - the cms image to edit
 * @param ownCollection - given, the image is picked from this collection alone, by those who may look through it, or
 * uploaded into it
 * @returns
 */
export default function CmsImageEditor({ cmsImage, capability, specialCollections, ownCollection }: PropTypes) {
    const submitter = Submitter.setCapability(UpdateImageSubmitter, capability)
    const ownReadable = specialCollections.find(collection => collection.special === ownCollection?.special)
    const [currentCollectionId, setCurrentCollectionId] = useState<number | null>(
        (ownCollection ? ownReadable?.id : cmsImage.image?.collectionId) ?? null
    )
    // What is done in the pop-up is given up when the cms image gets another image, as from an upload.
    const untouched = {
        over: cmsImage.imageId,
        selectedImage: cmsImage.image,
        uploading: ownCollection !== undefined && !ownReadable,
    }
    const [touched, setTouched] = useState(untouched)
    const current = touched.over === cmsImage.imageId ? touched : untouched
    const { selectedImage, uploading } = current

    const { panels } = useSpecialImagePanels()

    // The pager for the chosen collection, one stable identity per collection - the panel resets
    // and refetches when it changes. Special collections cannot be paged through the dynamic
    // action (it refuses them by ownership), so ids matching a special collection get that
    // service's own pager instead.
    const special = specialCollections.find(collection => collection.id === currentCollectionId)?.special
    const readPageOfSpecialCollection = special ? panels[special].readPageOfImagesInCollection : null
    const { run: readPageOfDynamicCollection } = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(
            ClientCapabilities.under(dynamicImageClientCapabilities, 'imageCollection'),
            'readPageOfImagesInCollection',
        ),
        { authorizerData: { visibility: collectionNotKnownHere } },
    ))
    const readPageOfImagesInCollectionAction = useMemo(
        (): ReadPageOfImagesInCollectionAction<typeof imagePageSize> | null => {
            if (currentCollectionId === null) return null
            if (readPageOfSpecialCollection) return readPageOfSpecialCollection
            return page => readPageOfDynamicCollection({
                params: {
                    paging: { page },
                    collectionId: currentCollectionId,
                },
            })
        },
        [currentCollectionId, readPageOfSpecialCollection, readPageOfDynamicCollection]
    )

    const isCollectionActive = (collection: { id: number }) => (
        collection.id === currentCollectionId
            ? 'scale-110 z-3 border-5 border-primary rounded-[1.25em] [&_img]:scale-120'
            : ''
    )

    const renderCollection = (collection: ExpandedImageCollection) => (
        <div
            key={collection.id}
            data-collection
            className={`
                relative shrink-0 mx-[.2em] size-[calc(14vmin+70px)]
                [&>*:last-child]:m-0 [&>*:last-child]:z-1
                ${
        isCollectionActive(collection)
        }
            `}
        >
            <button
                aria-label={`Vis bildene i ${collection.name}`}
                aria-pressed={collection.id === currentCollectionId}
                onClick={() => setCurrentCollectionId(collection.id)}
                className="
                    peer w-full h-full z-2 absolute bg-transparent text-transparent border-none
                    hover:cursor-pointer
                "
            />
            <CollectionCard
                className="
                    [&_img]:-z-1
                    peer-hover:[&_img]:scale-120
                "
                collection={collection}
            />
        </div>
    )

    // The save of a pick is not offered beside the upload, which saves another image.
    const imageToSave = uploading ? cmsImage.image : selectedImage
    const hasNewSelection = imageToSave !== null && imageToSave.id !== cmsImage.image?.id

    const picker = (
        <div className={`
            grid
            mobile:w-[calc(97vw-140px)] mobile:h-[calc(97vh-140px)] mobile:grid-cols-[auto_1fr]
            mobile:grid-rows-[1fr_auto] mobile:gap-[1em]
            max-mobile:w-full max-mobile:grid-cols-1 max-mobile:grid-rows-[1fr_auto_auto]
            ${uploading ? '' : 'max-mobile:h-[75svh] max-mobile:overflow-y-hidden'}
        `}>
            <div className="
                layer rounded-round p-2 col-[1/2] row-[1/2]
                max-mobile:hidden
            ">
                <div className="max-w-[150px] overflow-hidden">
                    <h2>Endre bilde</h2>
                    <div>
                        <p>Navn: {cmsImage.name}</p>
                        <i>ID: {cmsImage.id}</i>
                    </div>
                </div>
                <ChangeImage
                    submitter={submitter}
                    currentImage={cmsImage.image}
                    selectedImage={imageToSave}
                    picking={!uploading}
                    cmsImageId={cmsImage.id}
                />
            </div>
            {hasNewSelection && (
                <ChangeImageForm
                    submitter={submitter}
                    className="
                        row-[3/4]
                        mobile:hidden
                    "
                    cmsImageId={cmsImage.id}
                    selectedImage={imageToSave}
                />
            )}
            <div className="
                col-[2/3] row-[1/2] bg-base-100 overflow-scroll max-w-full w-full round
                [&>*]:isolate
                max-mobile:col-[1/2] max-mobile:my-[1em] max-mobile:mx-0
            ">
                {uploading && ownCollection?.uploadForm}
                {!uploading && (readPageOfImagesInCollectionAction ? (
                    <ImagePanel
                        readPageOfImagesInCollectionAction={readPageOfImagesInCollectionAction}
                        pageSize={imagePageSize}
                        selectionActive
                        onSelectedImageChange={image => setTouched({ ...current, selectedImage: image })}
                        defaultSelectedImage={selectedImage ?? undefined}
                    />
                ) : (
                    <p>Velg en samling for å se bildene i den</p>
                ))}
            </div>
            <div className="col-[1/3] row-[2/3] layer flex flex-col max-w-full p-4 rounded-round">
                <p className="
                    flex items-start gap-2 mb-2 max-w-[90ch] text-s text-base-content/80
                    [&>svg]:mt-[0.25em] [&>svg]:shrink-0
                ">
                    <FontAwesomeIcon icon={faInfo} />
                    <span>
                        {!ownCollection && 'Du ser bare bildesamlingene du administrerer. '}
                        Merk at bildet du velger blir synlig for alle som kan se siden det brukes på - også
                        for de som ikke har tilgang til samlingen bildet ligger i.
                    </span>
                </p>
                {ownReadable && (
                    <Button
                        type="button"
                        color="neutral"
                        className="self-start"
                        onClick={() => setTouched({ ...current, uploading: !uploading })}
                    >
                        {uploading ? `Velg fra ${ownReadable.name}` : 'Last opp nytt bilde'}
                    </Button>
                )}
                {!ownCollection && <div className="
                    flex max-w-full overflow-x-scroll min-h-[calc(14vmin+70px+5vmin)] items-center
                    [&>*:last-child:not([data-collection])]:min-w-[calc(14vmin+70px)]
                    [&>*:last-child:not([data-collection])]:h-[calc(14vmin+70px)]
                    [&>*:last-child:not([data-collection])]:border [&>*:last-child:not([data-collection])]:border-base-300
                    [&>*:last-child:not([data-collection])]:flex [&>*:last-child:not([data-collection])]:relative
                    [&>*:last-child:not([data-collection])]:round
                ">
                    {specialCollections.map(renderCollection)}
                    <Paging.Provider
                        paging={PagingContext.bind(DynamicImageCollectionPaging, {
                            authorizerData: { onlyAdministrated: true },
                        })}
                        startPage={{
                            pageSize: 12,
                            page: 0,
                        }}
                        details={collectionPagingDetails}
                        serverRenderedData={[]}
                    >
                        <Paging.EndlessScroll
                            paging={DynamicImageCollectionPaging}
                            renderer={renderCollection}
                        />
                    </Paging.Provider>
                </div>}
            </div>
            {!ownCollection && <ButtonLink
                className="
                    absolute w-[10em]
                    mobile:-top-[2%] mobile:-right-[2%]
                    max-mobile:top-[2%] max-mobile:left-[2%]
                "
                to={imageCollectionRoutes.list}
            >
                Gå til bilder
            </ButtonLink>}
        </div>
    )

    return <Form.Editable submitter={submitter} overlay>{picker}</Form.Editable>
}
