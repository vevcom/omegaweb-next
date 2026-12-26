import '@ow-server-only'
import { careerAdminLinks } from '@/app/(careers)/career/admin/links'
import { careerLinks } from '@/app/(careers)/links'
import { revueAdminLinks } from '@/app/(revue)/revue/(static-theme)/admin/links'
import { adminNavItemHref } from '@/components/NavBar/adminNavItemHref'
import { authPagePaths } from '@/pageKits/auth/paths'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { appHref } from '@/lib/sites/href'
import { Site } from '@/lib/sites/site'
import type { DomainContext } from '@/lib/sites/context'
import type { MetadataRoute } from 'next'

/** A crawler leaves alone every address that starts with one of these. */
const notCrawled = [
    adminNavItemHref,
    careerAdminLinks.frontpage(),
    revueAdminLinks.frontpage(),
    // The auth kit is mounted at the root of every site.
    ...Site.all.flatMap(site => Object.values(authPagePaths).map(path => appHref(site.pagesPath(path)))),
    careerLinks.companyLogin(),
    careerLinks.companyForgotPassword(),
    // Closed whole, and not only with the token their links carry.
    ...[careerLinks.companyPassword(''), careerLinks.companyVerifyEmail('')].map(href => appHref(href.split('?')[0])),
]

/** `*` stands for anything, also for the parameters before this one. */
const narrowedLists = [
    QueryParams.search, QueryParams.companyName, QueryParams.eventKinds, QueryParams.eventTags,
].map(({ name }) => `/*?*${name}=`)

/** What search engines may crawl on a domain. One that is no site's, as that set apart to sign in, has nothing for them. */
export function robotsOfDomain(context: DomainContext): MetadataRoute.Robots {
    const domain = context.siteDomain()
    if (!domain) return { rules: { userAgent: '*', disallow: '/' } }
    return {
        rules: {
            userAgent: '*',
            allow: '/',
            disallow: [
                // Also the address that counts the clicks on a job ad's apply button.
                '/api/',
                ...narrowedLists,
                ...notCrawled
                    .filter(href => context.serves(Site.ofPath(href)))
                    .map(href => context.resolveHref(href)),
            ],
        },
        sitemap: `${domain.origin}/sitemap.xml`,
    }
}
