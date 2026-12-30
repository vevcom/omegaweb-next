import type { avifSizesSmallestFirst } from './constants'
import type { Image, ImageCollection, ProcessedImageFiles } from '@/prisma-generated-pn-types'
import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'

/**
 * An image together with its resized variants. The variants are produced in the background after
 * upload, so `processedFiles` is null until that finishes.
 *
 * `type` says which of the two kinds of image this is, and decides which of the raster-only fields
 * carry anything: an svg has no `placeholderDataUrl` and never gets `processedFiles`, because the
 * uploaded file already serves every resolution. Nothing outside `imageLib.sourceForResolution` needs
 * to care - it resolves both kinds to a url.
 */
export type ExpandedImage = Image & {
    processedFiles: ProcessedImageFiles | null,
}

export type ImageSize = typeof avifSizesSmallestFirst[number]['name']

export type ImageResolution = ImageSize | 'ORIGINAL'

/**
 * An image collection enriched with a resolved cover image and its image count - the shape needed
 * to render a CollectionCard.
 */
export type ExpandedImageCollection = ImageCollection & {
    coverImage: ExpandedImage | null,
    numberOfImages: number,
}

/** The authorizer of an entry of a special collection, which needs no data, since the collection is its owner's. */
export type SpecialCollectionAuthorizer = RequireBuilder<
    Record<never, never>,
    never,
    UserGuaranteeOption,
    UserGuaranteeOption
>
