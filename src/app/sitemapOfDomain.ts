import '@ow-server-only'
import { careerJobAdLinks } from '@/app/(careers)/career/job-ads/links'
import { careerLinks } from '@/app/(careers)/links'
import { omegaJobAdLinks } from '@/app/(omegaweb)/job-ads/links'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { revueLinks } from '@/app/(revue)/links'
import { withFallback } from '@/app/ServerPage'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import { Session } from '@/auth/session/Session'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import { cabinArticleCapabilities } from '@/capabilities/cabin/article/capabilities'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { newStudentCapabilities } from '@/capabilities/newStudent/capabilities'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'
import { revueFrontpageCapabilities } from '@/capabilities/revue/frontpage/capabilities'
import { versionsCapabilities } from '@/capabilities/versions/capabilities'
import { LocalCache } from '@/lib/localCache'
import { maxPageSize } from '@/lib/paging/constants'
import { SharedCache, SharedCacheKey } from '@/lib/sharedCache'
import { DomainContext } from '@/lib/sites/context'
import { appHref } from '@/lib/sites/href'
import { Site } from '@/lib/sites/site'
import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { companyOperations } from '@/services/careers/companies/operations'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { newsOperations } from '@/services/news/operations'
import { permissionOperations } from '@/services/permissions/operations'
import { revueOperations } from '@/services/revue/operations'
import type { AllowedCapabilities } from '@/auth/authorizer/capabilities'
import type { Page as PageToRead } from '@/lib/paging/types'
import type { AppHref } from '@/lib/sites/href'
import type { SiteName } from '@/lib/sites/site'
import type { Company } from '@/prisma-generated-pn-types'
import type { MetadataRoute } from 'next'

type Visitor = Session<'NO_USER'>
type Page = { href: AppHref, lastModified?: Date }

/** Far below the 50 000 a sitemap may hold, so that Redis keeps up when many ask for the kept answer at once. */
const maxAddresses = 2_000

const sitemapKey = new SharedCacheKey<MetadataRoute.Sitemap>('sitemap')

/**
 * The pages of each site. A page of one thing has the address its `metadata` names. Left out on purpose: events and event
 * lists, a revue's group pages, the shop, article category lists, single image collections and the job ad archives.
 */
const pagesOf: Record<SiteName, (visitor: Visitor) => Promise<Page[]>> = {
    OMEGAWEB: async visitor => [
        { href: omegaLinks.frontpage() },
        { href: appHref('/terms') },
        ...allowedPages(runCapabilities(visitor, {
            '/new-student': { capability: newStudentCapabilities.read },
            '/cabin': { capability: cabinArticleCapabilities.read },
            '/news': { capability: newsCapabilities.readCurrent },
            '/news/archive': { capability: newsCapabilities.readOldPage },
            '/articles': { capability: articleCategoryCapabilities.readAll },
            [omegaJobAdLinks.list()]: { capability: jobAdCapabilities.readActive },
            '/committees': { capability: committeeCapabilities.search },
            '/interest-groups': { capability: interestGroupCapabilities.readMany },
            '/ombul': { capability: ombulCapabilities.readAll },
            '/image-collections': {
                capability: dynamicImageCapabilities.readCollectionPage,
                authorizerData: { onlyAdministrated: false },
            },
            '/versions': { capability: versionsCapabilities.readPage },
        })),
        ...await newsPages(visitor),
        ...await articlePages(visitor),
    ],
    CAREERS: async visitor => [
        { href: careerLinks.frontpage() },
        { href: appHref(Site.CAREERS.pagesPath('/terms')) },
        ...allowedPages(runCapabilities(visitor, {
            [careerLinks.about()]: { capability: careersTeamCapabilities.readDepartments },
            [careerJobAdLinks.list()]: { capability: jobAdCapabilities.readActive },
            [careerLinks.companies()]: { capability: companyCapabilities.readPage },
        })),
        ...await jobAdPages(visitor),
        ...await companyPages(visitor),
    ],
    REVUE: async visitor => [
        { href: appHref(Site.REVUE.pagesPath('/terms')) },
        ...allowedPages(runCapabilities(visitor, {
            [revueLinks.frontpage()]: { capability: revueFrontpageCapabilities.mainRevueInfo.read },
        })),
        ...await revuePages(visitor),
    ],
}

/**
 * The pages search engines are given on a domain: those a visitor may read, of the sites that have their canonical
 * addresses there. So a domain that is not the main one of its site, or is set apart to sign in, lists none.
 */
export async function sitemapOfDomain(context: DomainContext): Promise<MetadataRoute.Sitemap> {
    const origin = context.origin()
    const sites = origin ? Site.all.filter(site => DomainContext.originOfSite(site) === origin) : []
    if (sites.length === 0) return []
    // What another cache answers with may be a minute old already.
    const read = () => LocalCache.withNoneInForce(() => SharedCache.withNoneInForce(() => readSitemap(sites)))
    return SharedCache.inForce()?.remember(sitemapKey, read, origin) ?? read()
}

/** Reads as a visitor whoever asks, so that it is the same for everyone. */
async function readSitemap(sites: Site[]): Promise<MetadataRoute.Sitemap> {
    const visitor = Session.fromDefaultPermissions(await permissionOperations.readDefaultPermissions.internalCall({}))
    const pagesOfSites = await Promise.all(sites.map(async site => (
        (await pagesOf[site.name](visitor)).map(({ href, lastModified }) => ({
            url: DomainContext.publicUrl(site, href),
            lastModified,
        }))
    )))
    return pagesOfSites.flat().slice(0, maxAddresses)
}

/** The pages whose capability is allowed, each under its own path. */
function allowedPages(allowed: AllowedCapabilities<string>): Page[] {
    return Object.entries(allowed)
        .filter(([, { authorized }]) => authorized)
        .map(([path]) => ({ href: appHref(path) }))
}

async function jobAdPages(session: Visitor): Promise<Page[]> {
    const jobAds = await noneIfRefused(jobAdOperations.readActiveForSitemap({ session }))
    return jobAds.map(jobAd => ({ href: careerJobAdLinks.jobAd(jobAd), lastModified: jobAd.lastChanged }))
}

async function companyPages(session: Visitor): Promise<Page[]> {
    const companies = await noneIfRefused(everyRow(
        (page: PageToRead<number, Pick<Company, 'sponsorTier' | 'id'>>) => (
            companyOperations.readPage({ params: { paging: { page, details: {} } }, session })
        ),
        ({ sponsorTier, id }) => ({ sponsorTier, id }),
    ))
    return companies.map(company => ({ href: careerLinks.company(company), lastModified: company.updatedAt }))
}

async function newsPages(session: Visitor): Promise<Page[]> {
    const [current, old] = await Promise.all([
        noneIfRefused(newsOperations.readCurrent({ session })),
        noneIfRefused(everyRow(
            (page: PageToRead<number, { articleCreatedAt: Date, id: number }>) => (
                newsOperations.readOldPage({ params: { paging: { page, details: undefined } }, session })
            ),
            ({ article, id }) => ({ articleCreatedAt: article.createdAt, id }),
        )),
    ])
    return [...current, ...old].map(news => ({ href: omegaLinks.news(news) }))
}

async function articlePages(session: Visitor): Promise<Page[]> {
    const categories = await noneIfRefused(articleCategoryOperations.readAll({ session }))
    const pagesOfCategories = await Promise.all(categories.map(async ({ name }) => {
        // One may be deleted after they were listed.
        const category = await withFallback(
            articleCategoryOperations.read({ params: { name }, session }), null, ['NOT FOUND']
        )
        return category?.articles.map(article => ({ href: omegaLinks.article(category, article) })) ?? []
    }))
    return pagesOfCategories.flat()
}

async function revuePages(session: Visitor): Promise<Page[]> {
    const revues = await noneIfRefused(revueOperations.readMany({ session }))
    return revues.map(revue => ({ href: revueLinks.revue(revue) }))
}

function noneIfRefused<Row>(rows: Promise<Row[]>): Promise<Row[]> {
    return withFallback(rows, [], ['UNAUTHENTICATED', 'UNAUTHORIZED'])
}

/** The rows of every page of a paged read, until there are more than a sitemap has room for. */
async function everyRow<Row, Cursor>(
    readPage: (page: PageToRead<number, Cursor>) => Promise<Row[]>,
    cursorOf: (last: Row) => Cursor,
): Promise<Row[]> {
    const rows = await readPage({ pageSize: maxPageSize, page: 0, cursor: null })
    for (let page = 1; rows.length === page * maxPageSize && rows.length < maxAddresses; page++) {
        rows.push(...await readPage({ pageSize: maxPageSize, page, cursor: cursorOf(rows[rows.length - 1]) }))
    }
    return rows
}
