import '@ow-server-only'
import { domainContextOfRequest } from '@/app/domainContextOfRequest'
import { textOfHtml } from '@/lib/html/textOfHtml'
import { DomainContext } from '@/lib/sites/context'
import { appHref } from '@/lib/sites/href'
import { Site } from '@/lib/sites/site'
import type { SiteName } from '@/lib/sites/site'
import type { AppHref } from '@/lib/sites/href'
import type { ExpandedArticle } from '@/cms/articles/types'
import type { Metadata } from 'next'

const sites = {
    OMEGAWEB: {
        name: 'Sct. Omega Broderskab',
        description: 'Hjemmesiden for linjeforeningen Sanctus Omega Broderskab ved NTNU.',
    },
    CAREERS: {
        name: 'Contactor NTNU',
        description: 'Contactor knytter bedrifter til studenter i kybernetikk og robotikk og elektronisk '
            + 'systemdesign og innovasjon ved NTNU. Vi arrangerer bedriftspresentasjoner, stand og intervjudager.',
    },
    REVUE: {
        name: 'Omegarevyen',
        description: 'Omegarevyen, revyen til linjeforeningen Omega ved NTNU.',
    },
} as const satisfies Record<SiteName, { name: string, description: string }>

const maxDescriptionLength = 200

/** What every page of the site of the request has in its head and shares with, until the page says otherwise. */
export async function siteMetadataOfRequest() {
    const context = await domainContextOfRequest()
    const site = context.site()
    const { name, description } = sites[site.name]
    const url = canonicalUrl(context)
    return {
        metadataBase: new URL(context.origin() ?? DomainContext.originOfSite(site)),
        title: { default: name, template: `%s | ${name}` },
        description,
        alternates: { canonical: url },
        openGraph: {
            siteName: name,
            type: 'website',
            locale: 'nb_NO',
            url,
            images: { url: '/icon-512.png', width: 512, height: 512, alt: name },
        },
        twitter: { card: 'summary' },
    } as const satisfies Metadata
}

/**
 * What a page says of itself, in the `metadata` it gives `serverPage`. Next's metadata, and beside it what a link to
 * the page is shared with. An image of the page's own waits for a format link previews show, since the image worker
 * makes only avif.
 */
export type PageMetadata = Metadata & {
    /**
     * The page's own address, from its link object and without a query. However the address asked for is spelled, and
     * on whichever site the page is read, this is the one it names. Without it, that is the address asked for, without
     * its query, on the main domain of the site.
     */
    link?: AppHref,
    /** `'website'` when not said. */
    kind?: 'article' | 'website',
}

/**
 * What a page says of itself as Next takes it, laid over what is its site's. A description is plain text, of which the
 * first words are taken, and an empty one is the site's.
 */
export async function metadataOfPage(
    { link, kind = 'website', description, alternates, openGraph, ...own }: PageMetadata
): Promise<Metadata> {
    const site = await siteMetadataOfRequest()
    const url = link ? DomainContext.publicUrl(Site.ofPath(link), link) : site.alternates.canonical
    const shortDescription = firstWords(description ?? '')
    const described = shortDescription ? { description: shortDescription } : {}
    return {
        ...own,
        ...described,
        alternates: { canonical: url, ...alternates },
        // Next puts a page's openGraph in place of the layout's whole, so the site's is laid under it here.
        openGraph: {
            ...site.openGraph,
            ...(own.title && { title: own.title }),
            ...described,
            type: kind,
            url,
            ...openGraph,
        },
    }
}

export function firstTextOf(article: ExpandedArticle): string | undefined {
    return article.articleSections
        .toSorted((sectionA, sectionB) => sectionA.order - sectionB.order)
        .map(section => textOfHtml(section.cmsParagraph?.contentHtml ?? ''))
        .find(text => text !== '')
}

/**
 * The address of a page that names none of its own: the one asked for, without the query, on the main domain
 * of its site, as every link from outside. A domain set apart to sign in serves its pages alone.
 */
function canonicalUrl(context: DomainContext): string {
    const path = appHref(context.path.split('?')[0])
    if (context.isDedicatedAuthDomain()) return DomainContext.authDomainUrl(path)
    return DomainContext.publicUrl(context.site(), path)
}

function firstWords(text: string): string {
    const line = text.replace(/\s+/g, ' ').trim()
    if (line.length <= maxDescriptionLength) return line
    return `${line.slice(0, maxDescriptionLength).replace(/\s\S*$/, '')}…`
}
