'use client'
import { defineGlobalSearch } from '@/components/GlobalSearch/GlobalSearch'
import { omegawebSearchCapabilities } from '@/capabilities/omegawebSearch/capabilities'

/** The global search of Omega's site, on its own `searchAll`, which spans every category. */
const omegaGlobalSearch = defineGlobalSearch({
    capability: omegawebSearchCapabilities.searchAll,
    placeholder: 'Søk etter brukere, arrangementer, komitéer, nyheter og sider...',
})

export const OmegaGlobalSearchProvider = omegaGlobalSearch.GlobalSearchProvider
export const useOmegaGlobalSearch = omegaGlobalSearch.useGlobalSearch
export const OmegaSearchButton = omegaGlobalSearch.SearchButton
export const OmegaGlobalSearch = omegaGlobalSearch.GlobalSearch
