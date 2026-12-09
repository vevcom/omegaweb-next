import '@ow-server-only'
import { imageCollectionContract } from './contract'
import { imageOperations } from './operations'
import { defineSubOperation } from '@/services/serviceOperation'
import type { ImageExtension } from './constants'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { ImplementedEntry, Rule, RuleData } from '@/services/serviceContract'
import type { Awaitable } from '@/lib/awaitable'

/**
 * The operations of the image collections a service owns, from its implementation of
 * `imageCollectionContract`, whose every rule takes the data of `updateCollection`'s, the extensions it
 * takes on upload, which collections are its own, and `ruleData`, that data for a collection. An image's
 * entries are given its collection's. The owner writes and reads its collection rows itself, so nothing is
 * given under `internal`.
 */
export function implementImageCollectionOperations<
    EntryRule extends Rule,
    Marks extends ImageCollectionMarks,
>(
    imageCollection: ImplementedImageCollection<EntryRule, Marks>,
    options: ImageCollectionOptions<RuleData<NoInfer<EntryRule>>>,
) {
    return implementCollections(imageCollection, options)
}

/** The operations, with the rule's data as any object, which the function above holds to the rule. */
function implementCollections<Marks extends ImageCollectionMarks>(
    imageCollection: ImplementedImageCollection<Rule, Marks>,
    { allowedExtensions, ownsCollection, ruleData }: ImageCollectionOptions<object>,
) {
    const ofCollection = {
        authorizerData: ({ params, prisma }: CollectionArgs) => ruleData({ collectionId: params.collectionId, prisma }),
        ownershipCheck: ({ params, prisma }: CollectionArgs) => ownsCollection({
            collectionId: params.collectionId,
            prisma,
        }),
    }
    const ofImage = {
        authorizerData: async ({ params, prisma }: ImageArgs) => ruleData({
            collectionId: await collectionIdOfImage({ params, prisma }),
            prisma,
        }),
        ownershipCheck: async ({ params, prisma }: ImageArgs) => ownsCollection({
            collectionId: await collectionIdOfImage({ params, prisma }),
            prisma,
        }),
    }

    const uploadImage = defineSubOperation(imageCollectionContract.uploadImage, {
        operation: ({ prisma, params, data }) => imageOperations.uploadImage.internalCall({
            prisma,
            params,
            data,
            operationImplementationFields: { uploadAsStandardImage: null, allowedExtensions },
        }),
    })

    const uploadManyImages = defineSubOperation(imageCollectionContract.uploadManyImages, {
        operation: async ({ prisma, params, data }) => {
            for (const imageFile of data.imageFiles) {
                const imageName = params.useFileName ? imageFile.name.split('.')[0] : undefined
                await imageOperations.uploadImage.internalCall({
                    prisma,
                    params: {
                        collectionId: params.collectionId,
                    },
                    data: {
                        imageFile,
                        imageName,
                        imageAlt: imageFile.name.split('.')[0],
                        imageLicenseId: data.imageLicenseId,
                        imageCredit: data.imageCredit
                    },
                    operationImplementationFields: { uploadAsStandardImage: null, allowedExtensions }
                })
            }
        },
    })

    return {
        updateCollection: imageOperations.updateCollection.implement(imageCollection.updateCollection, ofCollection),
        destroyCollection: imageOperations.destroyCollection.implement(imageCollection.destroyCollection, ofCollection),
        uploadImage: uploadImage.implement(imageCollection.uploadImage, ofCollection),
        uploadManyImages: uploadManyImages.implement(imageCollection.uploadManyImages, ofCollection),
        readPageOfImagesInCollection: imageOperations.readPageOfImagesInCollection.implement(
            imageCollection.readPageOfImagesInCollection,
            ofCollection,
        ),
        updateImageMeta: imageOperations.updateImageMeta.implement(imageCollection.updateImageMeta, ofImage),
        destroyImage: imageOperations.destroyImage.implement(imageCollection.destroyImage, ofImage),
    } as const
}

async function collectionIdOfImage({ params, prisma }: ImageArgs) {
    return (await imageOperations.readCollectionOfImage.internalCall({ params, prisma })).id
}

type ImageCollectionKey = Exclude<keyof typeof imageCollectionContract, 'implement'>
type ImageCollectionMarks = Record<ImageCollectionKey, unknown>

/**
 * An owner's implementation of `imageCollectionContract`, on a key of its contract, with rules that
 * take the data of `updateCollection`'s and no implementation params. Each entry keeps its own mark,
 * and the rule's type is read from `updateCollection`, since it is not inferred through the marks.
 */
type ImplementedImageCollection<EntryRule extends Rule, Marks extends ImageCollectionMarks> =
    & {
        readonly [Key in keyof Marks]: ImplementedEntry<
            (typeof imageCollectionContract)[Key & ImageCollectionKey],
            Marks[Key],
            EntryRule,
            undefined
        >
    }
    & { readonly updateCollection: { readonly authorizer: EntryRule } }

type ImageCollectionOptions<EntryRuleData extends object> = {
    /** Which of the image system's extensions the owner's collections take on upload. */
    allowedExtensions: readonly ImageExtension[],
    ownsCollection: (args: OfCollection) => Awaitable<boolean>,
    ruleData: (args: OfCollection) => Awaitable<EntryRuleData>,
}

type OfCollection = { collectionId: number, prisma: PrismaPossibleTransaction<false> }

type CollectionArgs = { params: { collectionId: number }, prisma: PrismaPossibleTransaction<false> }

type ImageArgs = { params: { imageId: number }, prisma: PrismaPossibleTransaction<false> }
