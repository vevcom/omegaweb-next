import EventTag from './EventTag'
import { toggled } from '@/pageKits/events/filter'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { EventTag as EventTagT } from '@/prisma-generated-pn-types'
import type { EventLinks, EventListFilter } from '@/pageKits/events/links'

const pickedClassName = `
    relative
    hover:after:content-['✖'] hover:after:text-[length:4em] hover:after:text-base-content hover:after:absolute
    hover:after:left-1/2 hover:after:top-1/2 hover:after:-translate-x-1/2 hover:after:-translate-y-1/2
`

/** A tag that links to the list with it added to what it is narrowed to, or removed when it is picked. */
export default function TagLink({ tag, filter, listHref }: {
    tag: EventTagT,
    filter: EventListFilter,
    listHref: EventLinks['list'],
}) {
    const pickedTagNames = filter.tagNames ?? []
    return <SiteLink
        className={`
            no-underline
            ${pickedTagNames.includes(tag.name) ? pickedClassName : ''}
        `}
        href={listHref({ ...filter, tagNames: toggled(pickedTagNames, tag.name) })}
    >
        <EventTag eventTag={tag} />
    </SiteLink>
}
