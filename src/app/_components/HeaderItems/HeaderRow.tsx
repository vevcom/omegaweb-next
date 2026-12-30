import ArchiveLink from './ArchiveLink'
import BackLink from './BackLink'
import HeaderSearch from './HeaderSearch'
import type { AppHref } from '@/lib/sites/href'
import type { ReactNode } from 'react'

export type HeaderRowProps = {
    /** The page this one is under, such as the list an archive belongs to. */
    back?: { href: AppHref, label: string },
    /** What makes something new, such as an AddHeaderItemPopUp, or several of them. */
    createItem?: ReactNode,
    /** Shows a search, written to the `search` query param for the page to filter on. */
    search?: { value: string, label?: string },
    /** What else the page has, such as its filters and its settings. */
    headerItem?: ReactNode,
    archiveHref?: AppHref,
}

/**
 * The items at the top of a page, in the order every page has them: the way back, what makes something
 * new, the search, the page's own items and, at the right edge, the archive.
 */
export default function HeaderRow({ back, createItem, search, headerItem, archiveHref }: HeaderRowProps) {
    return (
        <div className="
            flex flex-wrap items-center gap-2
            empty:hidden
        ">
            {back && <BackLink {...back} />}
            {createItem}
            {search ? <>
                <HeaderSearch defaultValue={search.value} label={search.label} />
                {/* On a phone the parts of the header item lie in the row itself and may wrap in it. */}
                <div className="
                    flex-1 min-w-0 flex items-center justify-end
                    max-mobile:contents
                ">
                    {headerItem}
                </div>
            </> : headerItem}
            {archiveHref && <div className="ml-auto"><ArchiveLink href={archiveHref} /></div>}
        </div>
    )
}
