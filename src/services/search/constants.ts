import { eventSearchOptions } from '@/services/events/searchOptions'
import {
    faBriefcase,
    faBuilding,
    faCalendar,
    faNewspaper,
    faPeopleGroup,
    faUser,
    faUsers,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'
import type { SearchOptions } from './types'

export const searchCategoryNames = [
    'users',
    'events',
    'committees',
    'interestGroups',
    'news',
    'companies',
    'jobAds',
] as const

export type SearchCategory = typeof searchCategoryNames[number]

/** Longer searches fail the schemas, so search inputs stop here. */
export const searchMaxLength = 100
export const defaultSearchResultLimit = 5
export const singleCategorySearchResultLimit = 20

/** What the global search shows for each category. Whether a session gets its tab is `searchableCategories`'. */
export const searchCategories: Record<SearchCategory, {
    label: string,
    icon: IconDefinition,
    /** What a search of the category can be told to do otherwise, declared by its own service. */
    options?: SearchOptions,
}> = {
    users: { label: 'Brukere', icon: faUser },
    events: { label: 'Arrangementer', icon: faCalendar, options: eventSearchOptions },
    committees: { label: 'Komitéer', icon: faUsers },
    interestGroups: { label: 'Interessegrupper', icon: faPeopleGroup },
    news: { label: 'Nyheter', icon: faNewspaper },
    companies: { label: 'Bedrifter', icon: faBuilding },
    jobAds: { label: 'Jobbannonser', icon: faBriefcase },
}
