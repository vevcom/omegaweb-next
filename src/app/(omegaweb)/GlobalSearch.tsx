'use client'
import { defineGlobalSearch } from '@/components/GlobalSearch/GlobalSearch'
import { omegawebSearchClientCapabilities } from '@/capabilities/omegawebSearch/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

/** The global search of Omega's site, on its own `searchAll`, which spans every category. */
const omegaGlobalSearch = defineGlobalSearch({
    capability: ClientCapabilities.under(omegawebSearchClientCapabilities, 'searchAll'),
    placeholder: 'Søk etter brukere, arrangementer, komitéer, nyheter og sider...',
})

export const OmegaGlobalSearchProvider = omegaGlobalSearch.GlobalSearchProvider
export const useOmegaGlobalSearch = omegaGlobalSearch.useGlobalSearch
export const OmegaSearchButton = omegaGlobalSearch.SearchButton
export const OmegaGlobalSearch = omegaGlobalSearch.GlobalSearch
