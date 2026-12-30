import { narrowedListOf, toggled } from '@/pageKits/events/filter'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventKinds } from '@/services/events/kinds'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { EventPages } from '@/pageKits/events/config'
import type { EventListFilter } from '@/pageKits/events/links'

/**
 * The kinds a list of events is narrowed to, where the pages show several. A kind links to the list
 * with it added or removed, and "Alle" to the list of every kind.
 */
export default function EventKindFilter({ pages, filter, archive = false }: {
    pages: EventPages,
    filter: EventListFilter,
    /** Whether the list is the archive rather than the coming events. */
    archive?: boolean,
}) {
    if (!showsSeveralKinds(pages.config)) return null
    const linkTo = narrowedListOf(pages, archive)
    const pickedKinds = filter.kinds ?? []
    const nonePicked = pickedKinds.length === 0

    return <nav aria-label="Type arrangement" className="flex flex-wrap items-center gap-1">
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
