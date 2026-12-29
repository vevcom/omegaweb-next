import type { SiteApp } from '@/lib/sites/domainConfig'

export type AppPush = {
    /** What Apple or Google gave the app on the one phone. */
    token: string,
    app: SiteApp,
    title: string,
    body: string,
    /** A push with the tag of one that is shown takes its place. */
    tag: string,
    /** The page a tap opens, as a path of the app. */
    url: string | null,
}

/** Gone is a phone the app is no longer on, or that has a new token. Any other failure is thrown. */
export type AppPushOutcome = 'SENT' | 'GONE'
