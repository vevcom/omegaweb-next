import MobileNavBar from '@/components/NavBar/MobileNavBar'
import DesktopSideBar from '@/components/NavBar/DesktopSideBar'
import { sideBarExpandedCookie } from '@/components/NavBar/sideBarExpandedCookie'
import NavBar from '@/components/NavBar/NavBar'
import { navDef } from '@/components/NavBar/navDef'
import { omegaAuthRoutes } from '@/app/(omegaweb)/(auth)/routes'
import { adminNavDef } from '@/app/(omegaweb)/admin/adminNavDef'
import CompanyUserBand from '@/components/CompanyUserBand/CompanyUserBand'
import ScrollArea from '@/components/ScrollIndicator/ScrollArea'
import SiteTheme from '@/components/SiteTheme/SiteTheme'
import NavMenuProvider from '@/contexts/NavMenu'
import { OmegaGlobalSearch, OmegaGlobalSearchProvider } from '@/app/(omegaweb)/GlobalSearch'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { searchableCategories } from '@/components/GlobalSearch/searchableCategories'
import { omegawebSearchCategories } from '@/services/omegawebSearch/constants'
import { withFallback, withPageSession } from '@/app/ServerPage'
import { Theme, themes } from '@/lib/theme'
import { cookies } from 'next/headers'
import { preload } from 'react-dom'
import type { ReactNode } from 'react'

type PropTypes = {
    children: ReactNode
}

/**
 * Omega's site: the navigation around every page but the career pages (see the (careers) group), in
 * the theme the user has chosen. It loads with withPageSession rather than serverLayout, as the
 * registration pages are under it and must stay reachable for a user who has not finished
 * registering.
 */
export default async function OmegaWebLayout({ children }: PropTypes) {
    // The page's name in the bar. next/font would load it early on the career site and the revue too.
    preload('/fonts/OldLondon/OldLondon.woff', { as: 'font', type: 'font/woff', crossOrigin: 'anonymous' })

    const { serverSession, navUser } = await withPageSession(async (session) => {
        const profileRead = session.user
            ? await withFallback(userServerCapabilities.readProfile({ params: { username: session.user.username } }), null)
            : null
        return {
            serverSession: session,
            // The nav components get the fields they actually render rather than the whole
            // profile, so nothing beyond these reaches the client components among them.
            navUser: profileRead?.user ?? null,
        }
    })
    const navItems = await navDef.visible(serverSession)
    const adminNavItems = (await adminNavDef.visible(serverSession)).flatMap(group => group.links.map(link => ({
        name: link.name,
        href: link.href,
        icon: link.icon,
        group: group.header.title,
    })))
    const searchCategories = searchableCategories(omegawebSearchCategories, serverSession)
    // Anyone not logged in gets the default theme, which globals.scss already holds.
    const theme = serverSession.user?.theme ?? Theme.STANDARD
    const sideBarExpanded = (await cookies()).get(sideBarExpandedCookie)?.value === 'true'

    return (
        <div className="min-h-dvh text-base-content bg-base-200">
            <SiteTheme colors={themes[theme]} />
            <OmegaGlobalSearchProvider>
                <OmegaGlobalSearch navItems={navItems} adminNavItems={adminNavItems} categories={searchCategories} />
                <NavMenuProvider>
                    <div className="
                        grid grid-cols-[56px_minmax(0,1fr)] grid-rows-[56px_1fr_64px] gap-2 h-dvh max-w-[2560px] mx-auto
                        [grid-template-areas:'navBar_navBar'_'sideBar_content'_'sideBar_content']
                        pt-[calc(var(--gap)+env(safe-area-inset-top))] pr-[calc(var(--gap)+env(safe-area-inset-right))]
                        pb-[calc(var(--gap)+env(safe-area-inset-bottom))] pl-[calc(var(--gap)+env(safe-area-inset-left))]
                        transition-[grid-template-columns] duration-300 ease-[ease]
                        mobile:has-[>aside_[data-expanded=true]]:grid-cols-[220px_minmax(0,1fr)]
                        max-mobile:grid-cols-[minmax(0,1fr)]
                        max-mobile:[grid-template-areas:'navBar'_'content'_'mobileNavBar']
                    ">
                        <div className="[grid-area:navBar] col-span-full h-[56px] z-3 rounded-round">
                            <NavBar
                                isLoggedIn={navUser !== null}
                                profileImage={navUser?.image ?? null}
                                navItems={navItems}
                            />
                        </div>
                        <aside className="
                            [grid-area:sideBar] h-full w-full z-3
                            max-mobile:hidden
                        ">
                            <DesktopSideBar navItems={navItems} initiallyExpanded={sideBarExpanded} />
                        </aside>
                        <main className="[grid-area:content] min-h-0 overflow-hidden rounded-round">
                            <ScrollArea className="h-full" scrollerClassName="flex flex-col">
                                <CompanyUserBand
                                    companyUser={serverSession.companyUser}
                                    logoutHref={omegaAuthRoutes.logout.href}
                                />
                                {children}
                            </ScrollArea>
                        </main>
                        <div className="
                            hidden z-3 rounded-round overflow-hidden [grid-area:mobileNavBar]
                            max-mobile:block max-mobile:h-[64px] max-mobile:w-full
                        ">
                            <MobileNavBar
                                isLoggedIn={navUser !== null}
                                navItems={navItems}
                            />
                        </div>
                    </div>
                </NavMenuProvider>
            </OmegaGlobalSearchProvider>
        </div>
    )
}
