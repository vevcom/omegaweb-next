import { Require } from '@/auth/authorizer/Require'
import { searchContract } from '@/services/search/contract'
import { defineContract } from '@/services/serviceContract'

export const omegawebSearchContract = defineContract('omegawebSearch', {
    // The search of each category decides whether the session may search it.
    searchAll: searchContract.searchAll.implement({ authorizer: Require.nothing() }),
})
