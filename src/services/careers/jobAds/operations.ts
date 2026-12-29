import '@ow-server-only'
import { jobAdContract } from './contract'
import { bestSponsorThenNewest } from './constants'
import { newJobAdNotificationChannel } from './newJobAdNotificationChannel'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { omegaJobAdLinks } from '@/app/(omegaweb)/job-ads/links'
import { withLogo } from '@/services/careers/companies/withLogo'
import { jobAdLinks } from '@/pageKits/jobAds/links'
import { defineOperation } from '@/services/serviceOperation'
import { implementArticleOperations } from '@/cms/articles/implement'
import { withArticleRelations } from '@/cms/articles/withArticleRelations'
import { withOwnedParts } from '@/cms/articles/withOwnedParts'
import { withLinkedImage } from '@/cms/images/withLinkedImage'
import { implementSearchOperation } from '@/services/search/implement'
import { optionalFilters, or } from '@prisma/orm-postgres/orm-client'
import type { ExpandedJobAd, SimpleJobAd } from './types'
import type { FieldsOf, RowOf } from '@/prisma/types'
import type { Contract } from '@/prisma8-generated/contract.d'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { SearchFindArgs } from '@/services/search/implement'
import type { ModelCallbackTools } from '@prisma/orm-postgres/orm-client'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

const activeFirst = [
    ({ active }: FieldsOf<'JobAd'>, { fns }: ModelCallbackTools<Contract, 'JobAd', 'public'>) => (
        // Prisma 8 orders by no boolean.
        fns.raw`${active}::int`.returns('pg/int4@1').desc()
    ),
    ...bestSponsorThenNewest,
]

const article = implementArticleOperations(jobAdContract.article, {
    authorizerData: () => ({}),
    ownedArticles: async ({ prisma, implementationParams }) => {
        const jobAd = await prisma8Of(prisma).orm.public.JobAd
            .whereUnique({ id: implementationParams.jobAdId })
            .select('id')
            .include('article', owned => owned.with(withOwnedParts))
            .firstOrThrow()
        return [linked('JobAd', jobAd).article]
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

                return linked('JobAd', await prisma8Of(tx).orm.public.JobAd
                    .include('company', company => company.select('name'))
                    .create({
                        ...data,
                        articleId: createdArticle.id,
                        articleName: createdArticle.name,
                        company: company => company.connect({ id: companyId }),
                    }))
            })

            await newJobAdNotificationChannel.internal.createNotification.internalCall({
                data: {
                    title: `Ny jobbannonse: ${articleName}`,
                    message: `${jobAd.company.name} har lagt ut en ny jobbannonse: ${articleName}`,
                    url: omegaJobAdLinks.jobAd({ articleName, id: jobAd.id }),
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
    read: defineOperation(jobAdContract.read, {
        read: true,
        authorizerData: ({ prisma, params }) => prisma8Of(prisma).orm.public.JobAd
            .whereUnique({ id: params.id })
            .select('companyId')
            .firstOrThrow(),
        operation: async ({ prisma, params }): Promise<ExpandedJobAd> => {
            const jobAd = await prisma8Of(prisma).orm.public.JobAd
                .whereUnique({ id: params.id })
                .include('article', articleOfJobAd => articleOfJobAd.with(withArticleRelations))
                .include('company', company => company.with(withLogo))
                .firstOrThrow()
            return linked('JobAd', jobAd)
        }
    }),
    /** Every job ad of the company, the active ones first. */
    readOfCompany: defineOperation(jobAdContract.readOfCompany, {
        read: true,
        authorizerData: ({ params }) => ({ companyId: params.companyId }),
        operation: async ({ prisma, params }): Promise<SimpleJobAd[]> => {
            const jobAds = await jobAdsWithCover(prisma)
                .where({ companyId: params.companyId })
                .orderBy(activeFirst)
                .all()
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
            const jobAds = await jobAdsWithCover(prisma).where({ active: true }).orderBy(bestSponsorThenNewest).all()
            return jobAds.map(toSimpleJobAd)
        }
    }),
    /** The search for a site's job ad pages: the same matches on both sites, linking to the site's own. */
    search: implementSearchOperation(jobAdContract.search, {
        find: async ({ prisma, query, take }: SearchFindArgs<undefined, JobAdPagesConfig>) => {
            const jobAds = await prisma8Of(prisma).orm.public.JobAd
                .select('id', 'active')
                .include('article', articleOfJobAd => articleOfJobAd.select('name'))
                .include('company', company => company.select('name'))
                .where(({ articleName, company }) => or(
                    articleName.ilike(`%${query}%`),
                    company.some(({ name }) => name.ilike(`%${query}%`)),
                ))
                .orderBy(activeFirst)
                .with(found => take !== undefined && found.limit(take))
                .all()
            return jobAds.map(jobAd => linked('JobAd', jobAd))
        },
        toSearchResult: (jobAd, config) => ({
            key: `job-ad-${jobAd.id}`,
            href: jobAdLinks(config).jobAd({ articleName: jobAd.article.name, id: jobAd.id }),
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
        operation: async ({
            prisma, params: { paging: { page: { cursor, pageSize }, details: { name, type } } },
        }): Promise<SimpleJobAd[]> => {
            const jobAds = await jobAdsWithCover(prisma)
                .where({ active: false })
                .where(({ articleName }) => articleName.ilike(`%${name ?? ''}%`))
                .with(optionalFilters({ type: type ?? undefined }))
                .orderBy(({ id }) => id.asc())
                .with(inactive => cursor && inactive.cursor(cursor))
                .limit(pageSize)
                .all()
            return jobAds.map(toSimpleJobAd)
        }
    }),
    update: defineOperation(jobAdContract.update, {
        read: false,
        operation: ({ prisma, params: { id }, data }) => orNotFound(
            prisma8Of(prisma).orm.public.JobAd.whereUnique({ id }).updateFirst(data)
        )
    }),
    article,
    /** Destroys the job ad with its article and the article's cover image, so no article is left without an owner. */
    destroy: defineOperation(jobAdContract.destroy, {
        read: false,
        operation: async ({ prisma, params: { id } }) => {
            const { articleId } = await orNotFound(
                prisma8Of(prisma).orm.public.JobAd.whereUnique({ id }).select('articleId').deleteFirst()
            )
            await article.internal.destroy.internalCall({ params: { articleId } })
        }
    }),
} as const

/** The job ads as the lists show them. */
function jobAdsWithCover(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.JobAd
        .include('company', company => company.select('name', 'sponsorTier'))
        .include('article', articleOfJobAd => articleOfJobAd
            .include('coverImage', coverImage => coverImage.with(withLinkedImage)))
}

function toSimpleJobAd(row: RowOf<typeof jobAdsWithCover>): SimpleJobAd {
    const jobAd = linked('JobAd', row)
    return {
        ...jobAd,
        coverImage: jobAd.article.coverImage.image,
        companyName: jobAd.company.name,
        companySponsorTier: jobAd.company.sponsorTier,
    }
}
