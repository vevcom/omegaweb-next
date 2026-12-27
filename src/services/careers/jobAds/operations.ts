import '@ow-server-only'
import { jobAdContract } from './contract'
import {
    activeJobAdOrdering,
    articleAndCompanyIncluder,
    inactiveJobAdPageOrder,
    simpleArticleAndCompanyIncluder,
} from './constants'
import { newJobAdNotificationChannel } from './newJobAdNotificationChannel'
import { omegaJobAdRoutes } from '@/app/(omegaweb)/job-ads/routes'
import { jobAdPageKit } from '@/pageKits/jobAds/kit'
import { logoIncluder } from '@/services/careers/companies/constants'
import { defineOperation } from '@/services/serviceOperation'
import { sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import { implementArticleOperations } from '@/cms/articles/implement'
import { implementSearchOperation } from '@/services/search/implement'
import type { ExpandedJobAd, SimpleJobAd } from './types'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { SearchFindArgs } from '@/services/search/implement'
import type { PageKitConfig } from '@/lib/routes/pageKit'

const read = defineOperation(jobAdContract.read, {
    read: true,
    authorizerData: ({ prisma, params }) => prisma.jobAd.findUniqueOrThrow({
        where: { id: params.id },
        select: { companyId: true },
    }),
    operation: async ({ prisma, params }): Promise<ExpandedJobAd> => await prisma.jobAd.findUniqueOrThrow({
        where: {
            id: params.id,
        },
        include: {
            ...articleAndCompanyIncluder,
            company: {
                include: logoIncluder,
            }
        }
    })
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
        operation: async ({ prisma, data: { articleName, companyId, ...data } }) => {
            const jobAd = await prisma.$transaction(async tx => {
                const createdArticle = await article.internal.create.internalCall({
                    prisma: tx,
                    data: { name: articleName },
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
                        ...data,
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
    /** Every job ad of the company, the active ones first. */
    readOfCompany: defineOperation(jobAdContract.readOfCompany, {
        read: true,
        authorizerData: ({ params }) => ({ companyId: params.companyId }),
        operation: async ({ prisma, params }): Promise<SimpleJobAd[]> => {
            const jobAds = await prisma.jobAd.findMany({
                orderBy: [{ active: 'desc' }, ...activeJobAdOrdering],
                where: {
                    companyId: params.companyId,
                },
                include: simpleArticleAndCompanyIncluder,
            })
            return jobAds.map(toSimpleJobAd)
        }
    }),
    /**
     * This handler reads all active jobAds
     * @returns SimpleJobAd[] - all jobAds with coverImage
     */
    readActive: defineOperation(jobAdContract.readActive, {
        read: true,
        operation: async ({ prisma }): Promise<SimpleJobAd[]> => {
            const jobAds = await prisma.jobAd.findMany({
                orderBy: activeJobAdOrdering,
                where: {
                    active: true,
                },
                include: simpleArticleAndCompanyIncluder,
            })
            return jobAds.map(toSimpleJobAd)
        }
    }),
    /** The search for a site's job ad pages: the same matches on both sites, linking to the site's own. */
    search: implementSearchOperation(jobAdContract.search, {
        find: ({ prisma, query, take }: SearchFindArgs<undefined, PageKitConfig>) => prisma.jobAd.findMany({
            take,
            where: {
                OR: [
                    { article: { name: { contains: query, mode: 'insensitive' } } },
                    { company: { name: { contains: query, mode: 'insensitive' } } },
                ],
            },
            orderBy: [{ active: 'desc' }, ...activeJobAdOrdering],
            select: {
                id: true,
                active: true,
                article: { select: { name: true } },
                company: { select: { name: true } },
            },
        }),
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
            const { page, details } = params.paging
            const { where, ...selection } = sortedPageSelection(page, inactiveJobAdPageOrder)
            const jobAds = await prisma.jobAd.findMany({
                ...selection,
                where: {
                    AND: [{
                        active: false,
                        article: {
                            name: {
                                contains: details.name || '',
                                mode: 'insensitive',
                            }
                        },
                        type: details.type || undefined,
                    }, where],
                },
                include: simpleArticleAndCompanyIncluder,
            })
            return jobAds.map(toSimpleJobAd)
        }
    }),
    update: defineOperation(jobAdContract.update, {
        read: false,
        operation: async ({ prisma, params: { id }, data }) => await prisma.jobAd.update({
            where: { id },
            data,
        })
    }),
    article,
    /** Destroys the job ad with its article and the article's cover image, so no article is left without an owner. */
    destroy: defineOperation(jobAdContract.destroy, {
        read: false,
        operation: async ({ prisma, params: { id } }) => {
            const jobAd = await prisma.jobAd.delete({
                where: { id },
            })
            await article.internal.destroy.internalCall({ params: { articleId: jobAd.articleId } })
        }
    }),
} as const

function toSimpleJobAd(jobAd: Prisma.JobAdGetPayload<{ include: typeof simpleArticleAndCompanyIncluder }>): SimpleJobAd {
    return {
        ...jobAd,
        coverImage: jobAd.article.coverImage.image,
        companyName: jobAd.company.name,
        companySponsorTier: jobAd.company.sponsorTier,
    }
}
