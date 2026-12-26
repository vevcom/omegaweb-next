import { runCapabilities } from '@/auth/authorizer/capabilities'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { SearchCategory } from '@/services/search/constants'

/**
 * The categories among `categories` the session may search, each by the authorizer of its own `search`,
 * which decides whether the session gets the category's tab at all.
 */
export function searchableCategories(categories: readonly SearchCategory[], session: SessionMaybeUser): SearchCategory[] {
    const allowed = runCapabilities(session, {
        users: { capability: userCapabilities.search },
        events: { capability: eventCapabilities.search },
        committees: { capability: committeeCapabilities.search },
        interestGroups: { capability: interestGroupCapabilities.search },
        news: { capability: newsCapabilities.search },
        companies: { capability: companyCapabilities.search },
        jobAds: { capability: jobAdCapabilities.search },
    })
    return categories.filter(category => allowed[category].authorized)
}
