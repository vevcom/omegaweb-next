import { toggled } from '@/pageKits/events/filter'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventKinds } from '@/services/events/kinds'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { EventLinks, EventListFilter } from '@/pageKits/events/links'

/**
 * The kinds a list of events is narrowed to, where the pages show several. A kind links to the list
 * with it added or removed, and "Alle" to the list of every kind.
 */
export default function EventKindFilter({ config, listHref, filter }: {
    config: EventPagesConfig,
    /** The link to the list, narrowed to the filter it is given. */
    listHref: EventLinks['list'],
    filter: EventListFilter,
}) {
    if (!showsSeveralKinds(config)) return null
    const pickedKinds = filter.kinds ?? []
    const nonePicked = pickedKinds.length === 0

    return <nav aria-label="Type arrangement" className="
        flex items-center gap-1
        mobile:flex-wrap
        max-mobile:-m-1 max-mobile:p-1 max-mobile:w-0 max-mobile:min-w-[calc(100%+8px)] max-mobile:overflow-x-auto
    ">
        <SiteLink
            href={listHref({ ...filter, kinds: [] })}
            aria-current={nonePicked ? 'true' : undefined}
            className={choiceClassName(nonePicked)}
        >
            Alle
        </SiteLink>
        {config.kindsToShow.map(kind => {
            const picked = pickedKinds.includes(kind)
            return <SiteLink
                key={kind}
                href={listHref({ ...filter, kinds: toggled(pickedKinds, kind) })}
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
