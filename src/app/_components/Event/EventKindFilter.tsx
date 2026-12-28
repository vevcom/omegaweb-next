import KindLinks from './KindLinks'
import KindsPopUp from './KindsPopUp'
import { toggled } from '@/pageKits/events/filter'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventKinds } from '@/services/events/kinds'
import type { KindChoice } from './KindLinks'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { EventLinks, EventListFilter } from '@/pageKits/events/links'

/**
 * The kinds a list of events is narrowed to, where the pages show several. A kind links to the list
 * with it added or removed, and "Alle" to the list of every kind. On a phone they are in a pop-up.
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
    const choices: KindChoice[] = [
        { name: 'Alle', href: listHref({ ...filter, kinds: [] }), picked: nonePicked, leadsHere: nonePicked },
        ...config.kindsToShow.map(kind => ({
            name: eventKinds[kind].name,
            href: listHref({ ...filter, kinds: toggled(pickedKinds, kind) }),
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
