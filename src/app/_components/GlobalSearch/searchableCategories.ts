import { runCapabilities } from '@/auth/authorizer/capabilities'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { companyAuth } from '@/services/careers/companies/auth'
import type { AuthResultAny } from '@/auth/authorizer/AuthResult'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { SearchCategory } from '@/services/search/constants'

/**
 * The categories among `categories` the session may search, each by the rule of its own `search`,
 * which decides whether the session gets the category's tab at all.
 */
export function searchableCategories(categories: readonly SearchCategory[], session: SessionMaybeUser): SearchCategory[] {
    const capabilities = runCapabilities(session, {
        canSearchUsers: { capability: userCapabilities.search },
        canSearchEvents: { capability: eventCapabilities.search },
        canSearchCommittees: { capability: committeeCapabilities.search },
        canSearchInterestGroups: { capability: interestGroupCapabilities.search },
        canSearchNews: { capability: newsCapabilities.search },
        canSearchCompanies: companyAuth.search,
        canSearchJobAds: { capability: jobAdCapabilities.search },
    })
    const searchable: Record<SearchCategory, AuthResultAny> = {
        users: capabilities.canSearchUsers,
        events: capabilities.canSearchEvents,
        committees: capabilities.canSearchCommittees,
        interestGroups: capabilities.canSearchInterestGroups,
        news: capabilities.canSearchNews,
        companies: capabilities.canSearchCompanies,
        jobAds: capabilities.canSearchJobAds,
    }
    return categories.filter(category => searchable[category].authorized)
}
