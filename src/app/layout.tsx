import { SessionProvider } from '@/auth/session/useSession'
import EditModeProvider from '@/contexts/EditMode'
import PopUpProvider from '@/contexts/PopUp'
import { PageTitleProvider } from '@/contexts/PageTitle'
import DomainContextProvider from '@/contexts/DomainContextProvider'
import { DomainContext } from '@/lib/sites/context'
import { domainContextOfRequest } from '@/app/domainContextOfRequest'
import { siteMetadataOfRequest } from '@/app/sharingMetadata'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import FeedCorner from '@/components/Notifications/FeedCorner'
import ServiceWorkerRegister from '@/UI/ServiceWorkerRegister'
import { Theme, lightThemes } from '@/lib/theme'
import { PlayfairDisplay } from '@/styles/fonts/playfairDisplay'
import { Inter } from 'next/font/google'
import '@/styles/tailwind.css'
import '@/styles/globals.scss'
import { config } from '@fortawesome/fontawesome-svg-core'
import type { ReactNode } from 'react'
import type { Metadata, Viewport } from 'next'

config.autoAddCss = false

const inter = Inter({ subsets: ['latin'] })

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    // Lets the page paint into the status bar and home indicator areas instead of
    // being letterboxed between them. Each site's shell then keeps its bars clear of the
    // system UI with the safe-area insets.
    viewportFit: 'cover',
}

const metadataOfEverySite: Metadata = {
    keywords: ['Sanctus Omega Broderskab', 'Sct. Omega Broderskab', 'Sanctus Omega', 'Sct. Omega', 'Omega'],
    appleWebApp: {
        capable: true,
        title: 'Sct. Omega',
        // The only iOS value that lets the page draw behind the status bar - the
        // other two reserve an opaque strip for it. It forces light status bar
        // text, which is why the light themes need a scrim (see PR notes).
        statusBarStyle: 'black-translucent',
    },
}

export async function generateMetadata(): Promise<Metadata> {
    return { ...metadataOfEverySite, ...await siteMetadataOfRequest() }
}

type PropTypes = {
    children: ReactNode
}

/**
 * The document and what every page shares: the session, the contexts and the corner of the feed. What
 * the pages look like is up to the route groups - (omegaweb) is Omega's site with its navigation
 * and the user's theme, (careers) is the career site under /career with its own - so nothing here
 * paints a theme or a nav. Only the tone of the user's theme sits on <html>, so that pop-ups,
 * which teleport to the body, keep it; (careers) and (revue) set the tone of their own theme on
 * their wrappers.
 */
export default async function RootLayout({ children }: PropTypes) {
    const nextAuthSession = await RenderCacheServerSession.nextAuthSession()
    const domainContext = await domainContextOfRequest()

    const serverSession = await RenderCacheServerSession.fromNextAuth()
    const theme = serverSession.user?.theme ?? Theme.STANDARD

    return (
        <html lang="nb" data-tone={lightThemes.has(theme) ? 'light' : 'dark'} data-scroll-behavior="smooth">
            <body className={`
                ${inter.className}
                ${PlayfairDisplay.variable}
            `}>
                <ServiceWorkerRegister />
                <SessionProvider nextAuthSession={nextAuthSession} serverSession={serverSession.toJsObject()}>
                    <DomainContextProvider config={DomainContext.configForBrowser()} data={domainContext.toData()}>
                        <EditModeProvider>
                            <PopUpProvider>
                                <PageTitleProvider>
                                    <FeedCorner />
                                    {children}
                                </PageTitleProvider>
                            </PopUpProvider>
                        </EditModeProvider>
                    </DomainContextProvider>
                </SessionProvider>
            </body>
        </html>
    )
}
