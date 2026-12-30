import RevueWordmark from './RevueWordmark'
import { revueAuthPages } from '@/app/(revue)/revue/(static-theme)/(auth)/config'
import { omegaRoutes } from '@/app/(omegaweb)/routes'
import { revueAuthRoutes } from '@/app/(revue)/revue/(static-theme)/(auth)/routes'
import { revueTermsRoutes } from '@/app/(revue)/revue/(static-theme)/terms/routes'
import { innerClassName } from '@/app/(revue)/_lib/revueClassNames'
import LoginLink from '@/pageKits/auth/components/LoginLink'
import SiteLink from '@/components/SiteLink/SiteLink'

type PropTypes = {
    loggedIn: boolean,
}

const linkClassName = `
    text-m text-base-content/80 transition-colors
    hover:text-accent hover:no-underline
    focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent
`

export default function RevueFooter({ loggedIn }: PropTypes) {
    return (
        <footer className="mt-16 pb-[env(safe-area-inset-bottom)] bg-base-200 border-t border-accent/25">
            <div className={`
                ${innerClassName}
                flex justify-between items-start gap-10 py-12
                max-mobile:flex-col max-mobile:gap-8 max-mobile:py-10
            `}>
                <div className="flex flex-col gap-3">
                    <RevueWordmark />
                    <p className="max-w-[40ch] text-m text-base-content/80">
                        Revyen til linjeforeningen Omega ved NTNU.
                    </p>
                </div>
                <nav aria-label="Bunnmeny" className="
                    flex flex-col items-start gap-3
                    mobile:items-end
                ">
                    <SiteLink to={omegaRoutes.frontpage} toMainDomainServingSite className={linkClassName}>
                        Omegaveven
                    </SiteLink>
                    <SiteLink to={revueTermsRoutes.page} className={linkClassName}>Vilkår og personvern</SiteLink>
                    {loggedIn
                        ? <SiteLink to={revueAuthRoutes.logout} className={linkClassName}>Logg ut</SiteLink>
                        : <LoginLink config={revueAuthPages} className={linkClassName} />}
                </nav>
            </div>
        </footer>
    )
}
