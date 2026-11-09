'use client'
import ScrollArea from '@/components/ScrollIndicator/ScrollArea'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import { Fragment } from 'react'
import { usePathname } from 'next/navigation'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'
import type { NavGroupLinks } from '@/lib/navDef/groupedNavDef'

type PropTypes = {
    /** The groups of `adminNavDef` the session may open. */
    navigation: NavGroupLinks[]
    children: ReactNode
}

/**
 * The admin menu and the page next to it. On mobile only one of them shows at a time:
 * the menu on /admin, or the page with a link back to the menu.
 */
export default function AdminPanes({ navigation, children }: PropTypes) {
    const pathname = usePathname()
    // pathname takes form /admin/[currentPath]/... => ['', 'admin', '[currentPath]', ...]
    const currentPath = pathname.split('/').length > 2 ? pathname.split('/')[2] : 'admin'
    const onMenu = currentPath === 'admin'

    return <div className="
        flex gap-2 h-full max-w-full p-0
        max-mobile:flex-col max-mobile:gap-0
    ">
        <ScrollArea
            className={`
                shrink-0 min-w-[250px] bg-base-100 rounded-round
                max-mobile:min-w-0 max-mobile:grow
                ${onMenu ? '' : 'max-mobile:hidden'}
            `}
        >
            <aside className="flex flex-col gap-1 p-2 text-base-content">
                {
                    navigation.map(group => (
                        <Fragment key={group.header.title}>
                            <h3
                                className="
                                    flex items-center gap-2 mt-4 mb-1 mx-0
                                    first:mt-0
                                    py-2 px-3 border-b border-base-300 text-l font-bold text-base-content
                                    [&_svg]:text-[0.8em] [&_svg]:text-inherit
                                "
                            >
                                <FontAwesomeIcon icon={group.header.icon} className="text-base-content" />
                                {group.header.title}
                            </h3>
                            {
                                group.links.map(link => (
                                    <SiteLink
                                        key={link.key}
                                        href={link.href}
                                        className={`
                                            no-underline py-3 px-4 ml-6 transition-colors duration-300
                                            hover:text-primary
                                            ${link.key === currentPath ? 'text-primary' : 'text-base-content'}
                                        `}
                                    >
                                        {link.name}
                                    </SiteLink>
                                ))
                            }
                        </Fragment>
                    ))
                }
            </aside>
        </ScrollArea>
        <ScrollArea
            className={`
                grow min-w-0 bg-base-100 rounded-round
                ${onMenu ? 'max-mobile:hidden' : ''}
            `}
            scrollerClassName="p-2"
        >
            <SiteLink
                href={appHref('/admin')}
                className="
                    hidden gap-2 mb-2 py-2 px-4 rounded-inner bg-base-200 text-base-content no-underline transition-colors
                    duration-300
                    hover:bg-base-300
                    max-mobile:inline-flex max-mobile:items-center
                "
            >
                <FontAwesomeIcon icon={faArrowLeft} /> Tilbake
            </SiteLink>
            {children}
        </ScrollArea>
    </div>
}
