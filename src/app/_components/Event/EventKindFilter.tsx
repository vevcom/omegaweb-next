import KindLinks from './KindLinks'
import KindsPopUp from './KindsPopUp'
import { toggled } from '@/pageKits/events/filter'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventKinds } from '@/services/events/kinds'
import type { EventPages } from '@/pageKits/events/config'
import type { KindChoice } from './KindLinks'
import type { EventListFilter } from '@/pageKits/events/links'
import type { narrowedListOf } from '@/pageKits/events/filter'

/**
 * The kinds a list of events is narrowed to, where the pages show several. A kind links to the list
 * with it added or removed, and "Alle" to the list of every kind. On a phone they are in a pop-up.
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
    const choices: KindChoice[] = [
        { name: 'Alle', href: linkTo({ ...filter, kinds: [] }).href, picked: nonePicked, leadsHere: nonePicked },
        ...pages.config.kindsToShow.map(kind => ({
            name: eventKinds[kind].name,
            href: linkTo({ ...filter, kinds: toggled(pickedKinds, kind) }).href,
            picked: pickedKinds.includes(kind),
        })),
    ]

    return <>
        <div className="max-mobile:hidden">
            <KindLinks choices={choices} />
        </div>
        <KindsPopUp
            choices={choices}
            pickedText={pickedKinds.map(kind => eventKinds[kind].name).join(', ') || 'Alle typer'}
        />
    </>
}
