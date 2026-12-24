'use client'
import SiteLink from '@/components/SiteLink/SiteLink'
import SlideInMenu from '@/components/SlideInMenu/SlideInMenu'
import { Fragment } from 'react'
import { usePathname } from 'next/navigation'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { NavGroupLinks } from '@/lib/navDef/groupedNavDef'

type PropTypes = {
    /** The groups of `adminNavDef` the session may open. */
    navigation: NavGroupLinks[]
}

/** The menu of the admin pages, which on a phone is open on `/admin` itself. */
export default function SlideSidebar({ navigation }: PropTypes) {
    const pathname = usePathname()
    // pathname takes form /admin/[currentPath]/... => ['', 'admin', '[currentPath]', ...]
    const currentPath = pathname.split('/').length > 2 ? pathname.split('/')[2] : 'admin'

    return <div
        className="
            p-2 min-w-[250px] min-h-0 rounded-round overflow-y-scroll
            max-mobile:p-0 max-mobile:m-0 max-mobile:min-w-0 max-mobile:overflow-visible
        "
    >
        <SlideInMenu
            openLabel="Åpne adminmenyen"
            closeLabel="Lukk adminmenyen"
            openOnArrival={currentPath === 'admin'}
        >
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
        </SlideInMenu>
    </div>
}
