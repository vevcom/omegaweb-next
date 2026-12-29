import Item from './Item'
import UserNavigation from './UserNavigation'
import ReportButton from './ReportButton'
import NavBarTitle from './NavBarTitle'
import HomeLogoLink from './HomeLogoLink'
import EditModeNavIcon from './EditModeNavIcon'
import { OmegaSearchButton } from '@/app/(omegaweb)/GlobalSearch'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import LanguageSwitcher from '@/components/LanguageSwitcher/LanguageSwitcher'
import StandardImageServer from '@/components/Image/StandardImageServer'
import ProfilePicture from '@/components/User/ProfilePicture'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { NavLink } from '@/lib/navDef/navDef'

export type PropTypes = {
    isLoggedIn: boolean,
    profileImage: ExpandedImage | null,
    /** The nav items the session may open, as `visibleNavItems` leaves them. */
    navItems: NavLink[],
}

export default function NavBar({ isLoggedIn, profileImage, navItems }: PropTypes) {
    const navSize = 4
    const itemsForNav = navItems.slice(0, navSize - 1)

    return (
        <nav className="text-base-content text-m w-full h-[56px]">
            <ul className="w-full h-full flex flex-row justify-start items-center list-none">
                <li className="
                    flex items-center justify-center h-full relative bg-primary text-primary rounded-[calc(2*var(--gap))]
                    p-2
                ">
                    <HomeLogoLink className="flex items-center justify-center">
                        <div className="size-10 flex items-center justify-center">
                            <StandardImageServer
                                standardImage="LOGO_SIMPLE"
                                width={36}
                                alt="Omega-logo"
                                tint="var(--color-primary-content)"
                            />
                        </div>
                    </HomeLogoLink>
                </li>

                <PageTitleSetter title="" />
                <li className="min-w-0 ml-2 flex items-center" data-nav-title>
                    <NavBarTitle />
                </li>
                <li className="grow"></li>
                {
                    itemsForNav.map((item) => (
                        <li className="hidden" key={item.name}>
                            <Item name={item.name} href={item.href} />
                        </li>
                    ))
                }
                <li className="
                    mr-1
                    empty:hidden
                ">
                    <EditModeNavIcon className="[--edit-mode-icon-size:20px] size-12" />
                </li>
                <li className="
                    flex w-auto items-center gap-1
                    max-mobile:hidden
                ">
                    {!isLoggedIn && (
                        <LanguageSwitcher className="
                            flex items-center justify-center size-12 rounded-inner text-base-content transition-colors
                            duration-300
                            hover:text-primary
                            [&_svg]:size-5!
                        " />
                    )}
                    <OmegaSearchButton />
                    <ReportButton/>
                    <div className="
                        btn-primary relative m-0! size-[56px] p-0! flex items-center justify-center
                        rounded-[calc(2*var(--gap))]!
                    ">
                        {
                            profileImage ? (
                                <ProfilePicture
                                    profileImage={profileImage}
                                    width={42}
                                />
                            ) : (
                                <StandardImageServer
                                    standardImage="MAGISK_HATT"
                                    width={34}
                                    alt={isLoggedIn ? 'Profil' : 'Logg inn'}
                                    tint="var(--color-primary-content)"
                                />
                            )
                        }
                        <UserNavigation isLoggedIn={isLoggedIn} />
                    </div>
                </li>
                <li
                    aria-hidden
                    className="
                        hidden shrink-0 w-[calc(44px+2*var(--gap))]
                        max-mobile:[body:has([data-slide-sidebar-toggle])_&]:block
                    "
                />
            </ul>
        </nav>
    )
}
