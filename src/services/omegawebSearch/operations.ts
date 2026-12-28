import '@ow-server-only'
import { omegawebSearchContract } from './contract'
import { implementSearchAll } from '@/services/search/implement'
import { userOperations } from '@/services/users/operations'
import { eventOperations } from '@/services/events/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { newsOperations } from '@/services/news/operations'
import { companyOperations } from '@/services/careers/companies/operations'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { omegaJobAdPages } from '@/app/(omegaweb)/job-ads/config'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import type { omegawebSearchCategories } from './constants'
import type { SearchProvider } from '@/services/search/types'

/** The search of each category, the events and job ads made for Omega's own pages. */
const providers = {
    users: userOperations.search(),
    events: eventOperations.search([omegaEventPages]),
    committees: committeeOperations.search(),
    interestGroups: interestGroupOperations.search(),
    news: newsOperations.search(),
    companies: companyOperations.search(),
    jobAds: jobAdOperations.search(omegaJobAdPages),
} satisfies Record<typeof omegawebSearchCategories[number], SearchProvider>

export const omegawebSearchOperations = {
    searchAll: implementSearchAll(omegawebSearchContract.searchAll, { providers }),
} as const
