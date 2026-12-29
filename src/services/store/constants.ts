import type { Prisma, StoreFilePurpose } from '@/prisma-generated-pn-types'

/** A relation through which a row refers to a store file. */
export type StoreFileOwner = keyof Prisma.StoreFileInclude

/**
 * Every relation through which a row may refer to a store file. A relation added to the StoreFile
 * model is a type error here until it is listed.
 */
export const storeFileOwners = Object.keys({
    ombul: true,
    originalOfImage: true,
    microSizeOf: true,
    tinySizeOf: true,
    smallSizeOf: true,
    mediumSizeOf: true,
    largeSizeOf: true,
    hugeSizeOf: true,
    jpegOf: true,
} satisfies Record<StoreFileOwner, true>) as StoreFileOwner[]

export const storeUpkeep = {
    /** How often the worker of a purpose looks for orphans and for files to move. */
    intervalMs: 5 * 60 * 1000,
    /**
     * How old a file is before it can be an orphan. A file is stored before the row that owns it is
     * committed, so a new file with no owner may only be waiting for one.
     */
    orphanGraceMs: 60 * 60 * 1000,
    /** How many files are read from the database at a time. */
    batchSize: 200,
} as const

export const untrackedFiles = {
    /** How often the store is listed for files no StoreFile row names. */
    intervalMs: 60 * 60 * 1000,
    /** How many file names are listed and looked up in the database at a time. */
    batchSize: 500,
    /**
     * How long a file must have gone without a row on every run before it is destroyed. A day
     * outlasts any reset, restore or seeding of the database, during which every file looks untracked.
     */
    confirmAfterMs: 24 * 60 * 60 * 1000,
} as const

/**
 * The directory of each purpose, in the store and in the url of its files. The two image purposes
 * share one, since an image's files were all kept there before they had purposes.
 */
export const storeDirectories = {
    OMBUL: 'ombul',
    ORIGINAL_IMAGE: 'images',
    CACHE_IMAGE: 'images',
} as const satisfies Record<StoreFilePurpose, string>

/** The kinds of file that may be in the store, by the extension they are kept with. */
export const mimeTypesByExtension = {
    png: ['image/png'],
    jpeg: ['image/jpeg', 'image/jpg'],
    heic: ['image/heic'],
    avif: ['image/avif'],
    webp: ['image/webp'],
    svg: ['image/svg+xml', 'image/svg'],
    pdf: ['application/pdf'],
} as const satisfies Record<string, readonly [string, ...string[]]>
