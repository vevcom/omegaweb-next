import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { buildArticleFromConfig } from '@/seeder/src/buildArticleFromConfig'
import type { PrismaClient } from '@/prisma-generated-pn-client'
import type { Data } from '@/services/serviceOperation'
import type { SeedArticleConfig } from '@/seeder/src/buildArticleFromConfig'

type SeedArticleCategoryConfig = Pick<Data<typeof articleCategoryOperations.create>, 'name' | 'description'> & {
    articles: SeedArticleConfig[],
}

export const seedDevArticleCategoriesConfig = [
    {
        name: 'om omega',
        description: 'Lær om Omega',
        articles: [
            {
                name: 'om omega',
                coverImage: {
                    image: { dynamicImageSeededForCmsName: 'ohma' },
                },
                articleSections: [
                    {
                        cmsParagraph: {
                            file: 'about/about_1.md'
                        },
                        cmsLink: {
                            url: 'https://omega.ntnu.no',
                            text: 'Til forsiden'
                        }
                    },
                    {
                        cmsParagraph: {
                            file: 'about/about_2.md'
                        },
                        cmsImage: {
                            image: { dynamicImageSeededForCmsName: 'kappemann' },
                        }
                    }
                ]
            },
            {
                name: 'statutter',
                coverImage: {
                    image: { dynamicImageSeededForCmsName: 'ov' },
                },
                articleSections: [
                    {
                        cmsParagraph: {
                            file: 'statutter/statutter_1.md'
                        },
                        cmsLink: {
                            url: 'https://omega.ntnu.no',
                            text: 'Til forsiden'
                        }
                    },
                    {
                        cmsParagraph: {
                            file: 'statutter/statutter_2.md'
                        },
                        cmsImage: {
                            image: { dynamicImageSeededForCmsName: 'traktat' },
                        }
                    }
                ]
            },
        ]
    },
    {
        name: 'guider',
        description: 'Få hjelp med ting',
        articles: [
            {
                name: 'prikkreglement',
                coverImage: {
                    image: { dynamicImageSeededForCmsName: 'ov' },
                },
                articleSections: [
                    {
                        cmsParagraph: {
                            file: 'prikkreglement/prikkreglement_1.md'
                        },
                        cmsImage: {
                            image: { dynamicImageSeededForCmsName: 'traktat' },
                        }
                    }
                ]
            },
            {
                name: 'søknadsguide',
                coverImage: {
                    image: { dynamicImageSeededForCmsName: 'ov' },
                },
                articleSections: [
                    {
                        cmsParagraph: {
                            file: 'soknadsguide/soknadsguide_1.md'
                        },
                        cmsImage: {
                            image: { dynamicImageSeededForCmsName: 'kappemann' },
                        }
                    }
                ]
            }
        ]
    }
] as const satisfies SeedArticleCategoryConfig[]

/**
 * This upserts the existance of all categories - an existing category is not changed.
 * Then upserts the existance of all articles in each category.
 * If the article exists - it is not changed at all
 * If the article does not exist - it is created with all its sections and content
 * given by the config.
 */
export const seedDevArticleCategories = defineSeedOperation(async (prisma) => {
    await Promise.all(seedDevArticleCategoriesConfig.map(async category => {
        const categoryResult = await upsert({
            checkExistence: () => articleCategoryOperations.read.internalCall({ params: { name: category.name } }),
            create: () => articleCategoryOperations.create.internalCall({
                // Readable by everyone and edited through the ARTICLE_CATEGORY_ADMIN permission
                // rather than by any group: a requirement with no conditions can never be satisfied,
                // so the admin level admits only those who bypass it with that permission.
                data: {
                    name: category.name,
                    description: category.description,
                    visibilityRegularRequirements: [],
                    visibilityAdminRequirements: [{ conditions: [] }],
                }
            }),
            update: () => articleCategoryOperations.read.internalCall({ params: { name: category.name } }),
        })

        for (const article of category.articles) {
            await upsertArticleInCategory(
                prisma,
                { id: categoryResult.id, name: category.name },
                article
            )
        }
    }))
})

async function upsertArticleInCategory(
    prisma: PrismaClient,
    articleCategory: { id: number, name: string },
    article: SeedArticleConfig
) {
    return upsert({
        checkExistence: () => prisma8Of(prisma).orm.public.Article
            .where({ articleCategoryId: articleCategory.id, name: article.name })
            .select('id')
            .first(),
        create: () => createArticleInCategory(prisma, articleCategory.id, article),
        update: () => {},
    })
}

/**
 * This functions builds the article from config using the article operations.
 */
async function createArticleInCategory(
    prisma: PrismaClient,
    articleCategoryId: number,
    article: SeedArticleConfig
) {
    const createdArticle = await articleCategoryOperations.addArticleToCategory.internalCall({
        params: { id: articleCategoryId }
    })

    await buildArticleFromConfig({
        updateName: data => articleCategoryOperations.article.update.internalCall({
            implementationParams: { articleCategoryId },
            params: { articleId: createdArticle.id },
            data
        }),
        updateCoverImage: data => articleCategoryOperations.article.coverImage.internalCall({
            implementationParams: { articleCategoryId },
            params: { cmsImageId: createdArticle.coverImage.id },
            data
        }),
        addSection: data => articleCategoryOperations.article.addSection.internalCall({
            implementationParams: { articleCategoryId },
            params: { articleId: createdArticle.id },
            data
        }),
        updateSectionParagraph: (paragraphId, data) => articleCategoryOperations.article.sections.cmsParagraph.internalCall({
            implementationParams: { articleCategoryId },
            params: { paragraphId },
            data
        }),
        updateSectionImage: (cmsImageId, data) => articleCategoryOperations.article.sections.cmsImage.internalCall({
            implementationParams: { articleCategoryId },
            params: { cmsImageId },
            data
        }),
        updateSectionLink: (linkId, data) => articleCategoryOperations.article.sections.cmsLink.internalCall({
            implementationParams: { articleCategoryId },
            params: { linkId },
            data
        }),
        article,
        prisma,
    })

    return createdArticle
}
