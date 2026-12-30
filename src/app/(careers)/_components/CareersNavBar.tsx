import CareersWordmark from './CareersWordmark'
import { CareersMobileMenu, CareersNavDropdown } from './CareersNavMenus'
import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { omegaRoutes } from '@/app/(omegaweb)/routes'
import { companyLoginRoutes } from '@/app/(careers)/career/(company-auth)/company-login/routes'
import { careerRoutes } from '@/app/(careers)/routes'
import { careersAuthRoutes } from '@/app/(careers)/career/(auth)/routes'
import { innerClassName } from '@/app/(careers)/_lib/careersClassNames'
import { CAREERS_CONTACT_HREF } from '@/app/(careers)/_lib/careersSite'
import EditModeSwitch from '@/components/EditModeSwitch/EditModeSwitch'
import { CareersSearchButton } from '@/app/(careers)/GlobalSearch'
import LoginLink from '@/pageKits/auth/components/LoginLink'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { NavLink } from '@/lib/navDef/navDef'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    links: NavLink[],
    /** What belongs to the logged in user, kept apart from the pages of the site. */
    accountLinks: NavLink[],
    loggedIn: boolean,
    /** The page of the company a company user acts for, null for everyone else. */
    companyLink: { name: string, href: AppHref } | null,
    /** Whether the visitor has a place on Omega's own site: a member of Omega, not den gemene hob. */
    showOmegaLink: boolean,
}

const linkClassName = `
    text-s font-medium text-careers-navy/70 whitespace-nowrap transition-colors
    hover:text-careers-accent hover:no-underline
`

const dropdownItemClassName = `
    px-3 py-2.5 text-s font-medium text-careers-navy transition-colors
    hover:bg-base-100 hover:text-careers-accent hover:no-underline
`

const mobileItemClassName = `
    px-6 py-4 border-b border-careers-navy/5 text-m font-medium text-careers-navy/80 transition-colors
    hover:bg-careers-accent/5 hover:text-careers-accent hover:no-underline
`

const ownPageButtonClassName = `
    inline-flex items-center h-10 px-3.5 border border-careers-navy/15 text-s font-medium text-careers-navy
    whitespace-nowrap transition-colors
    hover:bg-careers-navy/5 hover:no-underline
`

const contactClassName = `
    bg-careers-accent text-white font-medium whitespace-nowrap transition-opacity
    hover:opacity-90 hover:text-white hover:no-underline
`

/**
 * The career site's navigation: the wordmark and the pages of the site with the way to get in touch,
 * then what belongs to the visitor, which on wide screens is a dropdown: their own pages once they are
 * logged in, and the logins of a student and of a company before. On narrow screens it all goes in a
 * menu, with the visitor's own page or the login beside it while there is room for it. The edit mode
 * switch is there for those who may edit the CMS content of the pages, and renders nothing for
 * everyone else.
 */
export default function CareersNavBar({ links, accountLinks, loggedIn, companyLink, showOmegaLink }: PropTypes) {
    // What the narrow navigation shows beside the menu: the visitor's own page on the site.
    const ownPage = accountLinks.find(link => link.key === 'profile') ?? companyLink

    const accountItems = (itemClassName: string) => (
        <>
            {companyLink && (
                <SiteLink href={companyLink.href} className={itemClassName}>{companyLink.name}</SiteLink>
            )}
            {accountLinks.map(link => (
                <SiteLink key={link.key} href={link.href} className={itemClassName}>{link.name}</SiteLink>
            ))}
            {showOmegaLink && (
                <SiteLink to={omegaRoutes.frontpage} toMainDomainServingSite className={itemClassName}>
                    Til Omegaveven
                </SiteLink>
            )}
        </>
    )

    const loginDropdown = (
        <CareersNavDropdown label="Logg inn">
            <LoginLink config={careersAuthPages} className={dropdownItemClassName}>Som student</LoginLink>
            <SiteLink to={companyLoginRoutes.page} servedOn="auth-domain" className={dropdownItemClassName}>
                Som bedrift
            </SiteLink>
        </CareersNavDropdown>
    )

    return (
        <header className="relative z-3 bg-base-200 border-b border-careers-line">
            <div className={`
                ${innerClassName}
                h-20 flex items-center justify-between gap-6
            `}>
                <SiteLink
                    to={careerRoutes.frontpage}
                    className="shrink-0 no-underline"
                    aria-label="Contactor, til forsiden"
                >
                    <CareersWordmark />
                </SiteLink>

                <div className="
                    hidden items-center
                    min-[1180px]:flex
                ">
                    <nav className="flex items-center gap-8" aria-label="Hovednavigasjon">
                        {links.map(link => (
                            <SiteLink key={link.key} href={link.href} className={linkClassName}>{link.name}</SiteLink>
                        ))}
                        <SiteLink href={CAREERS_CONTACT_HREF} className={`
                            ${contactClassName}
                            ml-2 px-5 py-2.5 text-s
                        `}>
                            Kontakt oss
                        </SiteLink>
                    </nav>
                    <div className="flex items-center gap-5 ml-5 pl-5 border-l border-careers-navy/10">
                        {loggedIn ? (
                            <CareersNavDropdown label="Min side">
                                {accountItems(dropdownItemClassName)}
                                <SiteLink to={careersAuthRoutes.logout} className={dropdownItemClassName}>
                                    Logg ut
                                </SiteLink>
                            </CareersNavDropdown>
                        ) : loginDropdown}
                        <CareersSearchButton className="size-10 text-careers-navy" />
                        <div className="
                            size-10
                            empty:hidden
                        ">
                            <EditModeSwitch />
                        </div>
                    </div>
                </div>

                <div className="
                    flex items-center gap-2
                    min-[1180px]:hidden
                ">
                    {loggedIn ? ownPage && (
                        <SiteLink href={ownPage.href} className={`
                            ${ownPageButtonClassName}
                            max-[480px]:hidden
                        `}>
                            {ownPage.name}
                        </SiteLink>
                    ) : (
                        <div className="max-[480px]:hidden">{loginDropdown}</div>
                    )}
                    <CareersSearchButton className="size-10 text-careers-navy" />
                    <div className="
                        size-10
                        empty:hidden
                    ">
                        <EditModeSwitch />
                    </div>
                    <CareersMobileMenu>
                        {links.map(link => (
                            <SiteLink key={link.key} href={link.href} className={mobileItemClassName}>{link.name}</SiteLink>
                        ))}
                        {accountItems(mobileItemClassName)}
                        {loggedIn ? (
                            <SiteLink to={careersAuthRoutes.logout} className={mobileItemClassName}>Logg ut</SiteLink>
                        ) : (
                            <>
                                <LoginLink config={careersAuthPages} className={`
                                    ${mobileItemClassName}
                                    min-[480px]:hidden
                                `}>
                                    Logg inn som student
                                </LoginLink>
                                <SiteLink to={companyLoginRoutes.page} servedOn="auth-domain" className={`
                                    ${mobileItemClassName}
                                    min-[480px]:hidden
                                `}>
                                    Logg inn som bedrift
                                </SiteLink>
                            </>
                        )}
                        <SiteLink href={CAREERS_CONTACT_HREF} className={`
                            ${contactClassName}
                            m-4 py-3 text-center text-m
                        `}>
                            Kontakt oss
                        </SiteLink>
                    </CareersMobileMenu>
                </div>
            </div>
        </header>
    )
}
