import {
    allowedExtensions,
    maxImageBatchSizeBytes,
    maxImageBatchSizeMb,
    maxImageCountInOneBatch,
    maxImageFileSizeBytes,
    maxImageFileSizeMb
} from './constants'
import { extensionForMimeType } from '@/services/store/fileExtensions'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { z } from 'zod'

/**
 * Checks the file against everything the image system can store, not against what the individual
 * implementation accepts - that subset is an operation field, enforced by the store when the file
 * is written. This is only here to keep obvious rubbish out before the operation runs.
 */
function fileHasAllowedExtension(file: File): boolean {
    return extensionForMimeType(file.type, allowedExtensions) !== null
}

const allowedFileTypesMessage = `Filtypen må være en av ${allowedExtensions.join(', ')}`

// A form with no file picked sends none, which is refused with the file types it may pick.
export const imageFileSchema = z.instanceof(File, { message: allowedFileTypesMessage }).refine(
    file => file.size < maxImageFileSizeBytes, `Bildet må være mindre enn ${maxImageFileSizeMb} MB`
).refine(
    fileHasAllowedExtension,
    allowedFileTypesMessage
)

/**
 * Exported so the services that implement an image collection (dynamic collections, the special
 * collections) can validate collection fields the way the subservice does.
 */
export const imageDataFieldSchemas = z.object({
    collectionName: z.string().max(40).min(2).trim(),
    collectionDescription: z.string().max(500).min(2).trim(),
    coverImageId: z.number().optional(),

    imageFile: imageFileSchema,
    imageFiles: z.array(z.instanceof(File))
        .refine(
            files => files.every(file => file.size < maxImageFileSizeBytes),
            `Alle filer må være mindre enn ${maxImageFileSizeMb} MB`
        )
        .refine(files => files.every(fileHasAllowedExtension), `Filtypen må være en av ${allowedExtensions.join(', ')}`)
        .refine(files => files.length > 0, 'Velg minst ett bilde')
        .refine(
            files => files.length <= maxImageCountInOneBatch,
            `Du kan bare laste opp mellom 1 og ${maxImageCountInOneBatch} bilder av gangen`
        )
        .refine(
            files => files.reduce((total, file) => total + file.size, 0) <= maxImageBatchSizeBytes,
            `Bildene kan til sammen være maks ${maxImageBatchSizeMb} MB per opplasting`
        ),
    imageName: z.string().max(50, 'Maks lengde er 50 tegn').min(2, 'Minimum lengde er 2 tegn').optional(),
    imageAlt: z.string().max(100, 'Maks lengde er 100 tegn').min(2, 'Minimum lengde er 2 tegn'),
    imageLicenseId: z.number().int().nullable().optional(),
    imageCredit: z.string().optional(),
    useFileName: z.boolean(),
})

export const imageParamsFieldSchemas = z.object({
    collectionId: z.number(),
    collectionName: z.string(),
    imageId: z.number(),
})

/**
 * A collection is identified either by its id or by its name. Exported because the services
 * implementing the collection operations take the same identifier.
 */
export const imageCollectionIdOrNameSchema = z.union([
    imageParamsFieldSchemas.pick({
        collectionId: true,
    }),
    imageParamsFieldSchemas.pick({
        collectionName: true,
    }),
])

/** A collection by its id alone, as the entries of `imageCollectionContract` name it. */
export const imageCollectionIdSchema = imageParamsFieldSchemas.pick({
    collectionId: true,
})

const imageId = imageParamsFieldSchemas.pick({
    imageId: true,
})

// By itself for the special collection's panel, which knows its collection.
export const imagePageParamsSchema = readPageInputSchemaObject(
    imageParamsFieldSchemas.pick({
        imageId: true,
    }),
    z.undefined(),
)

export const imageUploadDataSchema = imageDataFieldSchemas.pick({
    imageName: true,
    imageAlt: true,
    imageFile: true,
    imageLicenseId: true,
    imageCredit: true,
})

export const imageSchemas = {
    data: {
        uploadImage: imageUploadDataSchema,
        replaceImageFile: imageDataFieldSchemas.pick({
            imageFile: true,
        }),
    },
    params: {
        uploadImage: imageCollectionIdOrNameSchema,
        replaceImageFile: imageId,
        processImageVariants: imageId,
        retryImageProcessing: imageId,
        destroyImage: imageId,
        readCollectionOfImage: imageId,
    },
}
