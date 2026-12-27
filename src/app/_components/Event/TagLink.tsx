import EventTag from './EventTag'
import { toggled } from '@/pageKits/events/filter'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { EventTag as EventTagT } from '@/prisma-generated-pn-types'
import type { EventListFilter } from '@/pageKits/events/links'
import type { narrowedListOf } from '@/pageKits/events/filter'

const pickedClassName = `
    relative
    hover:after:content-['✖'] hover:after:text-[length:4em] hover:after:text-base-content hover:after:absolute
    hover:after:left-1/2 hover:after:top-1/2 hover:after:-translate-x-1/2 hover:after:-translate-y-1/2
`

/** A tag that links to the list with it added to what it is narrowed to, or removed when it is picked. */
export default function TagLink({ tag, filter, linkTo }: {
    tag: EventTagT,
    filter: EventListFilter,
    linkTo: ReturnType<typeof narrowedListOf>,
}) {
    const pickedTagNames = filter.tagNames ?? []
    return <SiteLink
        className={`
            no-underline
            ${pickedTagNames.includes(tag.name) ? pickedClassName : ''}
        `}
        to={linkTo({ ...filter, tagNames: toggled(pickedTagNames, tag.name) })}
    >
        <EventTag eventTag={tag} />
    </SiteLink>
}
