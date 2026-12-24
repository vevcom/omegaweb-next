export const docsTabs = ['users', 'developers'] as const
export type DocsTab = typeof docsTabs[number]

export const docsTabTitles = {
    users: 'Brukere',
    developers: 'Utviklere',
} as const satisfies Record<DocsTab, string>

/**
 * How long an answer of the docs server is kept. A release's docs never change, so production asks again only to
 * notice a new release. In development nothing is kept, so an edited page shows on reload.
 */
export const docsRevalidateSeconds = process.env.NODE_ENV === 'production' ? 300 : 0

/** How long one answer of the docs server may take. */
export const docsTimeoutMs = 5_000

/** How long the whole tree of a tab may take. What is not read by then is as what cannot be read. */
export const docsTreeTimeoutMs = 10_000

/** How many folders deep a tab may go. The folders below that are left out. */
export const docsMaxDepth = 8

/** The most characters the html of a page may have. The longest page of this repository has 15 000. */
export const docsHtmlMaxLength = 100_000

/** The most characters an `index.md` read for its links may have. The longest of this repository has 11 000. */
export const docsIndexMaxLength = 50_000

/** Where the docs server is, or null where the app runs without docs. */
export function docsServerUrl(): string | null {
    return process.env.DOCS_URL?.replace(/\/+$/, '') || null
}
