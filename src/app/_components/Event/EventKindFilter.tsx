import { toggled } from '@/pageKits/events/filter'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventKinds } from '@/services/events/kinds'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { EventPages } from '@/pageKits/events/config'
import type { EventListFilter } from '@/pageKits/events/links'
import type { narrowedListOf } from '@/pageKits/events/filter'

/**
 * The kinds a list of events is narrowed to, where the pages show several. A kind links to the list
 * with it added or removed, and "Alle" to the list of every kind.
 */
export default function EventKindFilter({ pages, linkTo, filter }: {
    pages: EventPages,
    /** The link to the list, narrowed to the filter it is given. */
    linkTo: ReturnType<typeof narrowedListOf>,
    filter: EventListFilter,
}) {
    if (!showsSeveralKinds(pages.config)) return null
    const pickedKinds = filter.kinds ?? []
    const nonePicked = pickedKinds.length === 0

    return <nav aria-label="Type arrangement" className="
        flex items-center gap-1
        mobile:flex-wrap
        max-mobile:-m-1 max-mobile:p-1 max-mobile:w-0 max-mobile:min-w-[calc(100%+8px)] max-mobile:overflow-x-auto
    ">
        <SiteLink
            to={linkTo({ ...filter, kinds: [] })}
            aria-current={nonePicked ? 'true' : undefined}
            className={choiceClassName(nonePicked)}
        >
            Alle
        </SiteLink>
        {pages.config.kindsToShow.map(kind => {
            const picked = pickedKinds.includes(kind)
            return <SiteLink
                key={kind}
                to={linkTo({ ...filter, kinds: toggled(pickedKinds, kind) })}
                aria-current={picked ? 'true' : undefined}
                className={choiceClassName(picked)}
            >
                {eventKinds[kind].name}
            </SiteLink>
        })}
    </nav>
}

function choiceClassName(picked: boolean) {
    return `
        px-3 py-1 rounded-inner no-underline whitespace-nowrap
        ${picked ? 'bg-primary text-primary-content font-bold' : 'text-base-content hover:bg-base-300'}
    `
}
