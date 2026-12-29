import {
    allowedExtensions,
    maxImageBatchSizeBytes,
    maxImageBatchSizeMb,
    maxImageCountInOneBatch,
    maxImageFileSizeBytes,
    maxImageFileSizeMb
} from './constants'
import { extensionForMimeType } from '@/services/store/fileExtensions'
import { StandardImage } from '@/prisma-generated-pn-types'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { z } from 'zod'
import type { ImageExtension } from './constants'

/** The file of an image collection that takes every type the image system can store. */
export const imageFileSchema = imageFileSchemaOf(allowedExtensions)

/**
 * Exported so the services that implement an image collection (dynamic collections, the special
 * collections) can validate collection fields the way the subservice does.
 */
export const imageDataFieldSchemas = z.object({
    collectionName: z.string().max(40, 'Maks lengde er 40 tegn').min(2, 'Minimum lengde er 2 tegn').trim(),
    collectionDescription: z.string().max(500, 'Maks lengde er 500 tegn').min(2, 'Minimum lengde er 2 tegn').trim(),
    coverImageId: z.number().optional(),

    imageFile: imageFileSchema,
    imageFiles: z.array(z.instanceof(File))
        .refine(
            files => files.every(file => file.size < maxImageFileSizeBytes),
            `Alle filer må være mindre enn ${maxImageFileSizeMb} MB`
        )
        .refine(files => files.every(file => isOfType(file, allowedExtensions)), fileTypesMessage(allowedExtensions))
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
    uploadAsStandardImage: z.nativeEnum(StandardImage).nullable(),
    allowedExtensions: z.array(z.enum(allowedExtensions)).readonly(),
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

/**
 * An image file of one of the types, for an owner whose collection takes fewer than the image system can store.
 * It goes by the type the browser says, to turn a file away before it is sent. The store decides by its content.
 */
export function imageFileSchemaOf(extensions: readonly ImageExtension[]) {
    // A form with no file picked sends none, which is refused with the file types it may pick.
    return z.instanceof(File, { message: fileTypesMessage(extensions) }).refine(
        file => file.size < maxImageFileSizeBytes, `Bildet må være mindre enn ${maxImageFileSizeMb} MB`
    ).refine(
        file => isOfType(file, extensions), fileTypesMessage(extensions)
    )
}

function isOfType(file: File, extensions: readonly ImageExtension[]) {
    return extensionForMimeType(file.type, extensions) !== null
}

function fileTypesMessage(extensions: readonly ImageExtension[]) {
    return `Filtypen må være en av ${extensions.join(', ')}`
}
