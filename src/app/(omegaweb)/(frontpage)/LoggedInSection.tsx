import SiteLink from '@/components/SiteLink/SiteLink'
import React from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faInbox } from '@fortawesome/free-solid-svg-icons'
import type { AppHref } from '@/lib/sites/href'

export default function LoggedInSection({
    title,
    link,
    layout = 'grid',
    span = 'full',
    emptyMessage = 'Ingenting å vise her enda',
    children,
}: {
    title: string,
    link: AppHref,
    /** 'rows' stacks full-width children instead of laying them out as a card grid. */
    layout?: 'grid' | 'rows',
    /** How much of the island row this section claims once there is room for two. */
    span?: 'full' | 'half',
    /** Shown in place of the list when there are no children to display. */
    emptyMessage?: string,
    children: React.ReactNode,
}) {
    const isEmpty = React.Children.count(children) === 0

    // Each section is its own island, so the page background shows between them. Two half
    // islands share a row once there is room; below the mobile breakpoint they stack instead.
    const spanClass = span === 'half'
        ? 'flex-[1_1_calc(50%-var(--gap))] max-mobile:basis-full'
        : 'flex-[1_1_100%]'
    // The rows height is fixed so the half islands line up; the empty placeholder matches it. Stacked, they
    // have no neighbour to line up with, and a row may be taller.
    const layoutClass = layout === 'rows' ? 'row-list mb-0! h-76 max-mobile:h-auto max-mobile:min-h-76' : 'image-card-list'

    return <section className={`
        min-w-0 bg-base-100 rounded-round p-6
        max-mobile:p-4
        ${spanClass}
    `}>
        <div className="
            w-full flex justify-between items-center gap-4
            [&>h4]:text-xl [&>h4]:font-bold [&>h4]:font-secondary
        ">
            <h4 className="text-base-content">{title}</h4>
            <SiteLink href={link} className="
                shrink-0 flex items-center h-10 px-4 rounded-inner btn-base text-m font-medium whitespace-nowrap
                no-underline
                hover:no-underline
                text-base-content
            ">Se flere</SiteLink>
        </div>
        <div className={`
            text-m mt-4
            ${layoutClass}
        `}>
            {isEmpty
                ? <div className="
                    h-76 flex flex-col items-center justify-center gap-2 text-center
                    [&>svg]:[font-size:calc(6*var(--gap))] [&>svg]:opacity-50
                    text-base-content
                ">
                    <FontAwesomeIcon icon={faInbox} />
                    <p className="text-base-content">{emptyMessage}</p>
                </div>
                : children}
        </div>
    </section>
}
