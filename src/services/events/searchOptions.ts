import type { SearchOptions } from '@/services/search/types'

/** The search window reads these through `searchCategories`, so this file is one the browser imports. */
export const eventSearchOptions = {
    includeArchive: { label: 'Ta med tidligere arrangementer', shortLabel: 'Tidligere arrangementer' },
} satisfies SearchOptions
