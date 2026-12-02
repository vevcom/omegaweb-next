import { newsDataFieldSchemas, newsParamsFieldSchemas } from './schemas'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { Require } from '@/auth/authorizer/Require'
import { doubleLevelVisibilityFilter } from '@/auth/visibility/visibilityFilter'
import { articleContract } from '@/services/cms/articles/contract'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { categorySearchContract } from '@/services/search/contract'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'
import type { Prisma } from '@/prisma-generated-pn-types'

/**
 * A news article's admin level decides who may edit, destroy, (un)publish or see it in draft, its
 * regular level who may see it once published. NEWS_ADMIN bypasses both levels for every article.
 * Both are given `{ visibility: DoubleLevelVisibilityMatrix }` as their data.
 */
const regularLevel = Require.permission('NEWS_ADMIN').or().levelOfDoubleVisibility({ level: 'REGULAR' })
const adminLevel = Require.permission('NEWS_ADMIN').or().levelOfDoubleVisibility({ level: 'ADMIN' })
const updateArticleImage = cmsImageAuth.updateRule(adminLevel)

/**
 * Passes when the article's `published` flag, given as its data, is `expected`. It fails
 * without a message of its own: it only picks which of the two levels applies, and the message
 * of the level that was checked is the one worth reporting.
 */
const isPublished = (expected: boolean) => Require.custom<{ published: boolean }>(
    ({ published }) => (published === expected ? { success: true } : { success: false })
)

/** The same rule as `read`, as a filter over a list of articles. NEWS_ADMIN lists them unfiltered. */
const visibleNews = Require.permission('NEWS_ADMIN').or().filter(({ session }): Prisma.NewsArticleWhereInput => ({
    OR: [
        { published: true, ...doubleLevelVisibilityFilter(session.memberships, 'REGULAR') },
        { published: false, ...doubleLevelVisibilityFilter(session.memberships, 'ADMIN') },
    ],
}))

const newsId = newsParamsFieldSchemas.pick({ id: true })
const articleOfNews = newsParamsFieldSchemas.pick({ newsId: true })

export const newsContract = defineContract('news', {
    create: {
        data: newsDataFieldSchemas.pick({
            name: true,
            description: true,
            endDateTime: true,
            visibilityAdminRequirements: true,
            visibilityRegularRequirements: true,
        }),
        authorizer: Require.permission('NEWS_ADMIN').or().permission('NEWS_CREATE'),
    },
    destroy: {
        params: newsId,
        authorizer: adminLevel,
    },
    readCurrent: {
        authorizer: visibleNews,
    },
    readOldPage: {
        params: readPageInputSchemaObject(newsId, z.undefined()),
        authorizer: visibleNews,
    },
    search: categorySearchContract.search.implement({ authorizer: visibleNews }),
    // Published articles are visible at the regular level, drafts only at the admin level.
    read: {
        params: newsId,
        authorizer: Require.anyOf(
            isPublished(true).allOf(regularLevel),
            isPublished(false).allOf(adminLevel),
        ),
    },
    update: {
        params: newsId,
        data: newsDataFieldSchemas.pick({ name: true, description: true, endDateTime: true }).partial(),
        authorizer: adminLevel,
    },
    setPublished: {
        params: newsId,
        data: newsDataFieldSchemas.pick({ published: true }),
        authorizer: adminLevel,
    },
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: newsId,
        authorizers: {
            readDoubleLevelMatrix: regularLevel,
            updateRegularLevel: adminLevel,
            updateAdminLevel: adminLevel,
        },
    }),
    newNewsArticleNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
    article: articleContract.implement({
        implementationParams: articleOfNews,
        authorizers: {
            update: adminLevel,
            addSection: adminLevel,
            reorderSections: adminLevel,
            coverImage: updateArticleImage,
        },
    }),
    articleSections: articleSectionContract.implement({
        implementationParams: articleOfNews,
        authorizers: {
            update: adminLevel,
            addPart: adminLevel,
            removePart: adminLevel,
            cmsParagraph: adminLevel,
            cmsImage: updateArticleImage,
            cmsLink: adminLevel,
        },
    }),
})
