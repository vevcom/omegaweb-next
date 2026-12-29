import { mimeTypesByExtension, storeDirectories } from './constants'
import type { StoreFileOwner } from './constants'
import type { StorableExtension } from './types'
import type { Prisma, StoreFilePurpose } from '@/prisma-generated-pn-types'

export const storeLib = {
    filePath,
    extensionForMimeType,
    mimeTypeForExtension,
    referredToByNone,
} as const

const canonicalExtensionByAlias = new Map<string, StorableExtension>([
    ['jpg', 'jpeg'],
])
const canonicalMimeTypeByExtension = new Map<string, string>(
    Object.entries(mimeTypesByExtension).map(([extension, mimeTypes]) => [extension, mimeTypes[0]])
)

/** The path a store file is served at, from the name its owning row keeps. */
function filePath(purpose: StoreFilePurpose, name: string): string {
    return `/store/${storeDirectories[purpose]}/${name}`
}

/**
 * Which of `candidates` this mime type spells, or null if it spells none of them. The caller decides
 * what is acceptable purely by what it passes as candidates - a mime type this table has never heard
 * of and one that names a format the caller did not ask for are the same answer.
 */
function extensionForMimeType<Extension extends StorableExtension>(
    mimeType: string,
    candidates: readonly Extension[],
): Extension | null {
    const normalized = mimeType.split(';')[0].trim().toLowerCase()
    return candidates.find(
        candidate => (mimeTypesByExtension[candidate] as readonly string[]).includes(normalized)
    ) ?? null
}

/**
 * The mime type to construct a File with, for a file read off disk by its extension, or null if no
 * known format is named that way. Used by the standard store.
 * Note that we are not simply doint image/${extension} because that would produce image/jpg for .jpg files,
 * and the store names every jpeg image .jpeg, so that would be wrong.
 * We need to get the canonical mime type for the extension, and the store will then use that to name the file correctly.
 */
function mimeTypeForExtension(extension: string): string | null {
    const normalized = extension.trim().toLowerCase().replace(/^\./, '')
    return canonicalMimeTypeByExtension.get(
        canonicalExtensionByAlias.get(normalized) ?? normalized
    ) ?? null
}

/** No row refers to the file through any of the relations. */
function referredToByNone(owners: readonly StoreFileOwner[]): Prisma.StoreFileWhereInput[] {
    return owners.map(owner => ({ [owner]: { is: null } }))
}
