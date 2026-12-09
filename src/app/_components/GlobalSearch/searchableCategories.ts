import { runCapabilities } from '@/auth/authorizer/capabilities'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'
import type { AuthResultAny } from '@/auth/authorizer/AuthResult'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { SearchCategory } from '@/services/search/constants'

/**
 * The categories among `categories` the session may search, each by the rule of its own `search`,
 * which decides whether the session gets the category's tab at all.
 */
export function searchableCategories(categories: readonly SearchCategory[], session: SessionMaybeUser): SearchCategory[] {
    const allowed = runCapabilities(session, {
        searchUsers: { capability: userCapabilities.search },
        searchEvents: { capability: eventCapabilities.search },
        searchCommittees: { capability: committeeCapabilities.search },
        searchInterestGroups: { capability: interestGroupCapabilities.search },
        searchNews: { capability: newsCapabilities.search },
        searchCompanies: { capability: companyCapabilities.search },
        searchJobAds: { capability: jobAdCapabilities.search },
    })
    const searchable: Record<SearchCategory, AuthResultAny> = {
        users: allowed.searchUsers,
        events: allowed.searchEvents,
        committees: allowed.searchCommittees,
        interestGroups: allowed.searchInterestGroups,
        news: allowed.searchNews,
        companies: allowed.searchCompanies,
        jobAds: allowed.searchJobAds,
    }
    return categories.filter(category => searchable[category].authorized)
}
