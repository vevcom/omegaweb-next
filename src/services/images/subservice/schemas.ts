import {
    allowedExtensions,
    maxImageBatchSizeBytes,
    maxImageBatchSizeMb,
    maxImageCountInOneBatch,
    maxImageFileSizeBytes,
    maxImageFileSizeMb
} from './constants'
import { imageLib } from './lib'
import { parseData } from '@/services/parseData'
import { storeLib } from '@/services/store/lib'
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
    collectionName: z.string().trim().min(2).max(40),
    collectionDescription: z.string().trim().min(2).max(500),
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
    imageName: z.string().max(50).min(2).optional(),
    imageAlt: z.string().max(100).min(2),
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

/** What an upload of one or many images gives, kept against a retry of it. */
export const uploadedImagesSchema = z.object({ imageCount: z.number() })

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

/** Refuses a file whose name cannot be what the image is called, saying which file it is. */
export function checkNamesFromFiles(
    { imageFiles, useFileName }: { imageFiles: File[], useFileName: boolean },
    context: z.RefinementCtx,
) {
    const { imageName, imageAlt } = imageDataFieldSchemas.shape
    imageFiles.forEach((file, index) => {
        // The name's limits come first, since they are the narrower.
        const schema = useFileName ? imageName.unwrap().pipe(imageAlt) : imageAlt
        const parsed = parseData(schema, imageLib.nameFromFile(file))
        if (parsed.success) return
        const { code, message } = parsed.error.issues[0]
        const wayOut = useFileName && code === 'too_big'
            ? '. Gi filen et kortere navn, eller slå av «Bruk filnavn som navn».'
            : ''
        context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['imageFiles', index],
            message: `${file.name}: Navnet ${message.charAt(0).toLowerCase()}${message.slice(1)}${wayOut}`,
        })
    })
}

function isOfType(file: File, extensions: readonly ImageExtension[]) {
    return storeLib.extensionForMimeType(file.type, extensions) !== null
}

function fileTypesMessage(extensions: readonly ImageExtension[]) {
    return `Filtypen må være en av ${extensions.join(', ')}`
}
