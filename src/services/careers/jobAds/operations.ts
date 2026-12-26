import '@ow-server-only'
import { jobAdContract } from './contract'
import { activeJobAdWhere, inactiveJobAdWhere, withActive } from './activity'
import {
    activeJobAdOrdering,
    articleAndCompanyIncluder,
    inactiveJobAdPageOrder,
    jobAdActivitySelection,
    jobAdChangeSelection,
    simpleArticleAndCompanyIncluder,
} from './constants'
import { newJobAdNotificationChannel } from './newJobAdNotificationChannel'
import { omegaJobAdRoutes } from '@/app/(omegaweb)/job-ads/routes'
import { jobAdPageKit } from '@/pageKits/jobAds/kit'
import { defineOperation } from '@/services/serviceOperation'
import { sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import { implementArticleOperations } from '@/cms/articles/implement'
import { externalOnly } from '@/cms/links/externalOnly'
import { cmsLinkOperations } from '@/cms/links/operations'
import { implementSearchOperation } from '@/services/search/implement'
import type { ExpandedJobAd, SimpleJobAd } from './types'
import type { JobAdDeadlineKind, JobAdStatistics, Prisma } from '@/prisma-generated-pn-types'
import type { SearchFindArgs } from '@/services/search/implement'
import type { PageKitConfig } from '@/lib/routes/pageKit'

const read = defineOperation(jobAdContract.read, {
    read: true,
    authorizerData: ({ prisma, params }) => prisma.jobAd.findUniqueOrThrow({
        where: { id: params.id },
        select: { companyId: true },
    }),
    operation: async ({ prisma, params }): Promise<ExpandedJobAd> => withActive(await prisma.jobAd.findUniqueOrThrow({
        where: {
            id: params.id,
        },
        include: articleAndCompanyIncluder,
    }), new Date())
})

const article = implementArticleOperations(jobAdContract.article, {
    authorizerData: () => ({}),
    ownedArticles: async ({ implementationParams }) => {
        const jobAd = await read.internalCall({ params: { id: implementationParams.jobAdId } })
        return [jobAd.article]
    }
})

export const jobAdOperations = {
    create: defineOperation(jobAdContract.create, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, data: {
            articleName, companyId, deadlineKind, applicationDeadline, lastActiveDay, ...data
        } }) => {
            const jobAd = await prisma.$transaction(async tx => {
                const createdArticle = await article.internal.create.internalCall({
                    prisma: tx,
                    data: { name: articleName },
                })
                const applyLink = await cmsLinkOperations.create.internalCall({
                    prisma: tx,
                    data: { text: 'Søk på stillingen', url: '' },
                })

                return tx.jobAd.create({
                    data: {
                        article: {
                            connect: {
                                id: createdArticle.id
                            }
                        },
                        company: {
                            connect: {
                                id: companyId
                            }
                        },
                        applyLink: {
                            connect: {
                                id: applyLink.id
                            }
                        },
                        ...data,
                        ...deadlineOf(deadlineKind, { applicationDeadline, lastActiveDay }),
                    },
                    include: {
                        company: {
                            select: {
                                name: true,
                            },
                        },
                    },
                })
            })

            await newJobAdNotificationChannel.internal.createNotification.internalCall({
                data: {
                    title: `Ny jobbannonse: ${articleName}`,
                    message: `${jobAd.company.name} har lagt ut en ny jobbannonse: ${articleName}`,
                    url: omegaJobAdRoutes.jobAd({ articleName, id: jobAd.id }).href,
                    audience: { permission: 'JOBAD_USE' },
                },
            })

            return jobAd
        }
    }),
    /**
     * This handler reads a jobAd by id or articleName and order
     * @param idOrName - id or articleName and order of jobAd to read (id or {articleName: string, order: number})
     * @returns ExpandedJobAd - the jobAd and its article
     */
    read,
    readLastActiveDay: defineOperation(jobAdContract.readLastActiveDay, {
        read: true,
        operation: async ({ prisma, params }) => {
            const { lastActiveDay } = await prisma.jobAd.findUniqueOrThrow({
                where: { id: params.id },
                select: { lastActiveDay: true },
            })
            return lastActiveDay
        },
    }),
    /** Every job ad of the company, the active ones first. */
    readOfCompany: defineOperation(jobAdContract.readOfCompany, {
        read: true,
        authorizerData: ({ params }) => ({ companyId: params.companyId }),
        operation: async ({ prisma, params }): Promise<SimpleJobAd[]> => {
            const now = new Date()
            const [active, inactive] = await Promise.all([activeJobAdWhere(now), inactiveJobAdWhere(now)].map(where => (
                prisma.jobAd.findMany({
                    orderBy: activeJobAdOrdering,
                    where: { companyId: params.companyId, ...where },
                    include: simpleArticleAndCompanyIncluder,
                })
            )))
            return [...active, ...inactive].map(jobAd => toSimpleJobAd(jobAd, now))
        }
    }),
    /**
     * This handler reads all active jobAds
     * @returns SimpleJobAd[] - all jobAds with coverImage
     */
    readActive: defineOperation(jobAdContract.readActive, {
        read: true,
        operation: async ({ prisma }): Promise<SimpleJobAd[]> => {
            const now = new Date()
            const jobAds = await prisma.jobAd.findMany({
                orderBy: activeJobAdOrdering,
                where: activeJobAdWhere(now),
                include: simpleArticleAndCompanyIncluder,
            })
            return jobAds.map(jobAd => toSimpleJobAd(jobAd, now))
        }
    }),
    /** What the address of each active ad is made of, and when what its page now shows of it was last written. */
    readActiveForSitemap: defineOperation(jobAdContract.readActiveForSitemap, {
        read: true,
        operation: async ({ prisma }) => {
            const jobAds = await prisma.jobAd.findMany({
                orderBy: activeJobAdOrdering,
                where: activeJobAdWhere(new Date()),
                select: jobAdChangeSelection,
            })
            return jobAds.map(({ id, articleName, updatedAt, article: { articleSections, ...ownArticle } }) => ({
                id,
                articleName,
                lastChanged: latestOf([
                    updatedAt,
                    ownArticle.updatedAt,
                    ownArticle.coverImage.updatedAt,
                    ...articleSections.flatMap(section => [
                        section.updatedAt,
                        section.cmsParagraph?.updatedAt,
                        section.cmsImage?.updatedAt,
                        section.cmsLink?.updatedAt,
                    ]),
                ]),
            }))
        }
    }),
    /**
     * The search for a site's job ad pages: the same matches on both sites, linking to the site's own. The
     * active ones come first, so an inactive one never takes the place of an active one under a limit.
     */
    search: implementSearchOperation(jobAdContract.search, {
        find: async ({ prisma, query, take }: SearchFindArgs<undefined, PageKitConfig>) => {
            const now = new Date()
            const [active, inactive] = await Promise.all([activeJobAdWhere(now), inactiveJobAdWhere(now)].map(where => (
                prisma.jobAd.findMany({
                    take,
                    where: {
                        AND: [where, {
                            OR: [
                                { article: { name: { contains: query, mode: 'insensitive' } } },
                                { company: { name: { contains: query, mode: 'insensitive' } } },
                            ],
                        }],
                    },
                    orderBy: activeJobAdOrdering,
                    select: {
                        id: true,
                        ...jobAdActivitySelection,
                        article: { select: { name: true } },
                        company: { select: { name: true } },
                    },
                })
            )))
            return [...active, ...inactive].slice(0, take).map(jobAd => withActive(jobAd, now))
        },
        toSearchResult: (jobAd, config) => ({
            key: `job-ad-${jobAd.id}`,
            href: jobAdPageKit.routes(config).jobAd({ articleName: jobAd.article.name, id: jobAd.id }).href,
            label: jobAd.article.name,
            sublabel: jobAd.active ? jobAd.company.name : `${jobAd.company.name} (utløpt)`,
            image: null,
        }),
    }),
    /**
     * This handler reads a page of inactive jobAds
     * @param paging - the page to read, includes details to filter by name (articleName) and the type.
     */
    readInactivePage: defineOperation(jobAdContract.readInactivePage, {
        read: true,
        operation: async ({ prisma, params }): Promise<SimpleJobAd[]> => {
            const now = new Date()
            const { page, details } = params.paging
            const jobAds = await prisma.jobAd.findMany({
                ...sortedPageSelection(page, inactiveJobAdPageOrder, {
                    ...inactiveJobAdWhere(now),
                    article: {
                        name: {
                            contains: details.name || '',
                            mode: 'insensitive',
                        }
                    },
                    type: details.type || undefined,
                }),
                include: simpleArticleAndCompanyIncluder,
            })
            return jobAds.map(jobAd => toSimpleJobAd(jobAd, now))
        }
    }),
    update: defineOperation(jobAdContract.update, {
        read: false,
        operation: async ({ prisma, params: { id }, data }) => await prisma.jobAd.update({
            where: { id },
            data: { ...data, ...(data.deadlineKind && deadlineOf(data.deadlineKind, data)) },
        })
    }),
    updateApplyLink: cmsLinkOperations.update.implement(jobAdContract.updateApplyLink, {
        ownershipCheck: ({ prisma, params, implementationParams }) => (
            ownsApplyLink(prisma, implementationParams.jobAdId, params.linkId)
        ),
        beforeRun: externalOnly,
    }),
    /** Counts each of the ads that is active once, and leaves out the others, as every count here does. */
    countShown: defineOperation(jobAdContract.countShown, {
        read: false,
        operation: async ({ prisma, params }) => {
            const jobAds = await prisma.jobAd.findMany({
                where: { id: { in: params.countedIds }, ...activeJobAdWhere(new Date()) },
                select: { id: true },
            })
            await Promise.all(jobAds.map(({ id }) => count(prisma, id, 'shown')))
        },
    }),
    countOpened: defineOperation(jobAdContract.countOpened, {
        read: false,
        authorizerData: ({ prisma, params }) => companyOfCounted(prisma, params.countedId),
        operation: async ({ prisma, params }) => {
            const jobAd = await prisma.jobAd.findFirst({
                where: { id: params.countedId, ...activeJobAdWhere(new Date()) },
                select: { id: true },
            })
            if (jobAd) await count(prisma, jobAd.id, 'opened')
        },
    }),
    /** Counts the press of an ad's apply button. */
    followApplyLink: cmsLinkOperations.follow.implement(jobAdContract.followApplyLink, {
        authorizerData: ({ prisma, implementationParams }) => companyOfCounted(prisma, implementationParams.jobAdId),
        ownershipCheck: ({ prisma, params, implementationParams }) => (
            ownsApplyLink(prisma, implementationParams.jobAdId, params.linkId)
        ),
        afterRun: async ({ prisma, implementationParams }) => {
            const jobAd = await prisma.jobAd.findFirst({
                where: {
                    id: implementationParams.jobAdId,
                    applyLink: { url: { not: '' } },
                    ...activeJobAdWhere(new Date()),
                },
                select: { id: true },
            })
            if (jobAd) await count(prisma, jobAd.id, 'applyClicked')
        },
    }),
    readStatistics: defineOperation(jobAdContract.readStatistics, {
        read: true,
        operation: async ({ prisma, params }): Promise<JobAdStatistics[]> => {
            const jobAds = await prisma.jobAd.findMany({
                where: { id: { in: params.ids } },
                select: { id: true, statistics: true },
            })
            return jobAds.map(({ id, statistics }) => (
                statistics ?? { jobAdId: id, shown: 0, opened: 0, applyClicked: 0 }
            ))
        },
    }),
    article,
    /** Destroys the job ad with its apply link, its article and the article's cover image, so none is left on its own. */
    destroy: defineOperation(jobAdContract.destroy, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params: { id } }) => {
            const jobAd = await prisma.jobAd.delete({
                where: { id },
            })
            await cmsLinkOperations.destroy.internalCall({ params: { linkId: jobAd.applyLinkId } })
            await article.internal.destroy.internalCall({ params: { articleId: jobAd.articleId } })
        }
    }),
} as const

async function ownsApplyLink(prisma: Prisma.TransactionClient, id: number, linkId: number) {
    const { applyLinkId } = await prisma.jobAd.findUniqueOrThrow({ where: { id }, select: { applyLinkId: true } })
    return applyLinkId === linkId
}

/** One statement for each ad, so that no count is lost, and no two calls hold rows the other waits for. */
async function count(prisma: Prisma.TransactionClient, jobAdId: number, counter: 'shown' | 'opened' | 'applyClicked') {
    await prisma.jobAdStatistics.upsert({
        where: { jobAdId },
        create: { jobAdId, [counter]: 1 },
        update: { [counter]: { increment: 1 } },
    })
}

/** The company of an ad to be counted, and none for an ad that does not exist, which is not counted. */
async function companyOfCounted(prisma: Prisma.TransactionClient, id: number) {
    const jobAd = await prisma.jobAd.findUnique({ where: { id }, select: { companyId: true } })
    return { companyId: jobAd?.companyId ?? null }
}

/** The deadline is written whole: the date that does not count for the kind is cleared, and so is one left out. */
function deadlineOf(deadlineKind: JobAdDeadlineKind, { applicationDeadline, lastActiveDay }: {
    applicationDeadline?: Date,
    lastActiveDay?: Date,
}) {
    return deadlineKind === 'DATE'
        ? { deadlineKind, applicationDeadline, lastActiveDay: null }
        : { deadlineKind, applicationDeadline: null, lastActiveDay: lastActiveDay ?? null }
}

function latestOf(dates: (Date | undefined)[]) {
    return new Date(Math.max(...dates.map(date => date?.getTime() ?? 0)))
}

function toSimpleJobAd(
    jobAd: Prisma.JobAdGetPayload<{ include: typeof simpleArticleAndCompanyIncluder }>,
    now: Date,
): SimpleJobAd {
    return {
        ...withActive(jobAd, now),
        coverImage: jobAd.article.coverImage.image,
        companyLogo: jobAd.company.logoImage,
        companyName: jobAd.company.name,
        companySponsorTier: jobAd.company.sponsorTier,
    }
}
