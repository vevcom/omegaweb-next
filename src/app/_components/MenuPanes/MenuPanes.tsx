'use client'
import ScrollArea from '@/components/ScrollIndicator/ScrollArea'
import SiteLink from '@/components/SiteLink/SiteLink'
import { isAtOrUnderPage, isAtPage } from '@/lib/sites/pageAddress'
import { usePathname } from 'next/navigation'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronRight, faListUl } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'
import type { NavGroupHeader } from '@/lib/navDef/groupedNavDef'
import type { NavLink } from '@/lib/navDef/navDef'
import type { LinkHref } from '@/lib/routes/link'

export type MenuPaneGroup = {
    header?: NavGroupHeader
    links: NavLink[]
    /** For what ends or takes something away, such as logging out. */
    error?: boolean
}

type PropTypes = {
    groups: MenuPaneGroup[]
    /** The page of the section that is its menu. On a phone it shows the menu alone. */
    root: LinkHref
    /** Each link with its own icon, for a menu whose groups do not say it. */
    linkIcons?: boolean
    /** For pages laid out as islands: the page pane adds no panel and no scroll of its own. */
    bare?: boolean
    /** What stands over the menu where it is the whole screen, on a phone. */
    header?: ReactNode
    children: ReactNode
}

/**
 * The menu of a section and the page next to it. On a phone only one of them shows:
 * the menu on the section's root, or the page with a button to the menu in a notch of its corner.
 */
export default function MenuPanes({ groups, root, linkIcons = false, bare = false, header, children }: PropTypes) {
    const pathname = usePathname()
    const onMenu = isAtPage(pathname, root)
    // The longest link the address is at or under, so that a link to the section itself does not win over its pages.
    const current = onMenu ? undefined : groups
        .flatMap(group => group.links)
        .filter(link => isAtOrUnderPage(pathname, link.href))
        .sort((linkOne, linkTwo) => linkTwo.href.length - linkOne.href.length)
        .at(0)

    return <div className="
        flex gap-2 h-full min-h-0 max-w-full
        max-mobile:flex-col max-mobile:gap-0
    ">
        <ScrollArea
            className={`
                shrink-0 min-w-[250px]
                max-mobile:min-w-0 max-mobile:grow
                ${onMenu ? '' : 'max-mobile:hidden'}
            `}
        >
            <nav aria-label="Undermeny" className="flex flex-col gap-2 text-base-content">
                {header && <div className="
                    hidden
                    max-mobile:block
                ">{header}</div>}
                {groups.map(group => (
                    <section key={group.links[0]?.key} className="rounded-round bg-base-100 overflow-hidden">
                        {group.header && (
                            <h3 className="
                                flex items-center gap-2 m-0 pt-4 pb-2 px-4 text-m font-bold text-base-content
                                [&_svg]:text-[0.8em] [&_svg]:text-inherit
                            ">
                                <FontAwesomeIcon icon={group.header.icon} />
                                {group.header.title}
                            </h3>
                        )}
                        {group.links.map(link => (
                            <SiteLink
                                key={link.key}
                                href={link.href}
                                aria-current={link.key === current?.key ? 'page' : undefined}
                                className={`
                                    flex items-center gap-3 pl-4 no-underline transition-colors duration-300
                                    hover:bg-base-200
                                    last:*:border-b-0
                                    [&_svg]:text-inherit
                                    ${group.error ? '' : 'hover:text-primary'}
                                    ${link.key === current?.key ? 'text-primary' : restingColor(group)}
                                `}
                            >
                                {linkIcons && <FontAwesomeIcon icon={link.icon} className="w-[1.2em]!" />}
                                {/* The line between two rows begins after the icon. */}
                                <span className="
                                    flex grow items-center justify-between gap-2 py-3 pr-4 border-b border-base-300
                                    max-mobile:py-4
                                ">
                                    {link.name}
                                    {!group.error && (
                                        <FontAwesomeIcon
                                            icon={faChevronRight}
                                            className="
                                                hidden! text-s opacity-60
                                                max-mobile:block!
                                            "
                                        />
                                    )}
                                </span>
                            </SiteLink>
                        ))}
                    </section>
                ))}
            </nav>
        </ScrollArea>
        <div
            data-menu-notch
            className={`
                relative flex flex-col grow min-w-0 min-h-0
                ${onMenu ? 'max-mobile:hidden' : ''}
            `}
        >
            {bare
                ? <div className="grow min-h-0">{children}</div>
                : <ScrollArea className="grow bg-base-100 rounded-round" scrollerClassName="p-2">{children}</ScrollArea>}
            {/* The notch's corner is the button's rounding and the gap around it, so the two curves run side by side. */}
            <SiteLink
                to={root}
                aria-label="Meny"
                title="Meny"
                className="
                    hidden absolute bottom-0 right-0 z-2 pt-2 pl-2 bg-base-200
                    rounded-tl-[calc(var(--rounding)+var(--gap))]
                    [--cut:radial-gradient(circle_at_0_0,transparent_var(--rounding),var(--color-base-200)_var(--rounding))]
                    max-mobile:block
                    before:content-[''] before:absolute before:bottom-full before:right-0 before:size-(--rounding)
                    before:bg-(image:--cut)
                    after:content-[''] after:absolute after:right-full after:bottom-0 after:size-(--rounding)
                    after:bg-(image:--cut)
                "
            >
                <span className="
                    flex items-center justify-center size-12 rounded-round bg-base-100 text-base-content transition-colors
                    duration-300
                    hover:bg-base-300
                ">
                    <FontAwesomeIcon icon={faListUl} />
                </span>
            </SiteLink>
        </div>
    </div>
}

function restingColor(group: MenuPaneGroup) {
    return group.error ? 'text-error' : 'text-base-content'
}
