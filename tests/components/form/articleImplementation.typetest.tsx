import Article from '@/components/Cms/Article/Article'
import ArticleSection from '@/components/Cms/ArticleSection/ArticleSection'
import CmsImage from '@/components/Cms/CmsImage/CmsImage'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import { cabinArticleClientCapabilities } from '@/capabilities/cabin/article/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { Require } from '@/auth/authorizer/Require'
import { articleContract } from '@/services/cms/articles/contract'
import { implementArticleOperations, implementSpecialArticle } from '@/services/cms/articles/implement'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { implementArticleSectionOperations } from '@/services/cms/articleSections/implement'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const admin = Require.permission('NEWS_ADMIN')
const adminImage = cmsImageAuth.updateAuthorizer(admin)
const articleId = z.object({ ownerId: z.number() })
const sectionAuthorizers = {
    update: admin,
    addPart: admin,
    removePart: admin,
    cmsParagraph: admin,
    cmsImage: adminImage,
    cmsLink: admin,
}
const articleAuthorizers = {
    update: admin,
    addSection: admin,
    reorderSections: admin,
    coverImage: adminImage,
    sections: sectionAuthorizers,
}
const owner = defineContract('articleTestOwner', {
    read: { authorizer: Require.nothing() },
    article: articleContract.implement({ implementationParams: articleId, authorizers: articleAuthorizers }),
    sections: articleSectionContract.implement({ implementationParams: articleId, authorizers: sectionAuthorizers }),
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: articleId,
        authorizers: { readDoubleLevelMatrix: admin, updateRegularLevel: admin, updateAdminLevel: admin },
    }),
})
const options = { ownedArticles: () => [], authorizerData: () => ({}) }

// The operations of an owner's articles, from its implementation of the sub-contract alone.

implementArticleOperations(owner.article, options)
// @ts-expect-error The owner's whole contract.
implementArticleOperations(owner, options)
// @ts-expect-error The implementation of the sections' sub-contract, which holds no article.
implementArticleOperations(owner.sections, options)
// @ts-expect-error The implementation of another sub-contract.
implementArticleOperations(owner.visibility, options)

const looseCover = defineContract('articleTestLooseCover', {
    article: articleContract.implement({
        implementationParams: articleId,
        authorizers: { ...articleAuthorizers, coverImage: admin },
    }),
})
const looseSectionImage = defineContract('articleTestLooseSectionImage', {
    article: articleContract.implement({
        implementationParams: articleId,
        authorizers: { ...articleAuthorizers, sections: { ...sectionAuthorizers, cmsImage: admin } },
    }),
})
// @ts-expect-error A cover image's authorizer that does not ask for the linked image's collection.
implementArticleOperations(looseCover.article, options)
// @ts-expect-error A section image's authorizer that does not ask for the linked image's collection.
implementArticleOperations(looseSectionImage.article, options)

const special = defineContract('specialArticleTestOwner', {
    read: { authorizer: Require.nothing() },
    article: articleContract.implement({
        authorizers: { ...articleAuthorizers, update: Require.permission('CABIN_ADMIN') },
    }),
    sections: articleSectionContract.implement({ authorizers: sectionAuthorizers }),
})

implementSpecialArticle(special.article, { special: 'CABIN_PAGE' })
// @ts-expect-error The owner's whole contract.
implementSpecialArticle(special, { special: 'CABIN_PAGE' })
// @ts-expect-error The implementation of the sections' sub-contract, which holds no article.
implementSpecialArticle(special.sections, { special: 'CABIN_PAGE' })

const looseSpecial = defineContract('specialArticleTestLooseSectionImage', {
    article: articleContract.implement({
        authorizers: { ...articleAuthorizers, sections: { ...sectionAuthorizers, cmsImage: admin } },
    }),
})
// @ts-expect-error A section image's authorizer that does not ask for the linked image's collection.
implementSpecialArticle(looseSpecial.article, { special: 'CABIN_PAGE' })

// The operations of an owner's sections outside any article, from its implementation of the sections' sub-contract.

const sectionOptions = { ownedSections: () => [], authorizerData: () => ({}) }
implementArticleSectionOperations(owner.sections, sectionOptions)
// The sections an article holds are the same sub-contract's.
implementArticleSectionOperations(owner.article.sections, sectionOptions)
// @ts-expect-error The implementation of the article, which holds the sections.
implementArticleSectionOperations(owner.article, sectionOptions)
// @ts-expect-error The implementation of another sub-contract.
implementArticleSectionOperations(owner.visibility, sectionOptions)
// @ts-expect-error A section image's authorizer that does not ask for the linked image's collection.
implementArticleSectionOperations(looseSectionImage.article.sections, sectionOptions)

// The parts take the capabilities of an owner's implementation, bound with the owner's values: the implementation
// params once, and the authorizer data grouped as the capabilities are, for the authorizers that need data.

declare const article: Parameters<typeof Article>[0]['article']
declare const section: Parameters<typeof ArticleSection>[0]['articleSection']
const entry = { visibility: EMPTY_VISIBILITY }
const image = { ...entry, linkedImageCollection: null }
const sectionsData = {
    update: entry,
    addPart: entry,
    removePart: entry,
    cmsParagraph: entry,
    cmsImage: image,
    cmsLink: entry,
}
const articleData = { update: entry, addSection: entry, reorderSections: entry }
const newsBound = ClientCapabilities.bind(ClientCapabilities.under(newsClientCapabilities, 'article'), {
    implementationParams: { newsId: 1 },
    authorizerData: { ...articleData, coverImage: image, sections: sectionsData },
})
const cabinBound = ClientCapabilities.bind(ClientCapabilities.under(cabinArticleClientCapabilities, 'article'), {
    authorizerData: {
        coverImage: { linkedImageCollection: null },
        sections: { cmsImage: { linkedImageCollection: null } },
    },
})

const newsSectionsBound = ClientCapabilities.under(newsBound, 'sections')

export const taken = <>
    <Article article={article} capabilities={newsBound} />
    <Article article={article} capabilities={cabinBound} />
    <ArticleSection articleSection={section} capabilities={newsSectionsBound} />
    <ArticleSection
        articleSection={section}
        capabilities={ClientCapabilities.bind(
            ClientCapabilities.under(ClientCapabilities.under(newsClientCapabilities, 'article'), 'sections'),
            {
                implementationParams: { newsId: 1 },
                authorizerData: sectionsData,
            },
        )}
    />
    <CmsImage cmsImage={article.coverImage} width={500} capability={ClientCapabilities.under(newsBound, 'coverImage')} />
    <CmsImage
        cmsImage={article.coverImage}
        width={500}
        capability={ClientCapabilities.under(newsSectionsBound, 'cmsImage')}
    />
</>

export const refused = <>
    {/* @ts-expect-error An article is given its owner's capabilities. */}
    <Article article={article} />
    {/* @ts-expect-error The sections' capabilities where the article's are asked for. */}
    <Article article={article} capabilities={newsSectionsBound} />
    {/* @ts-expect-error The capabilities of another sub-contract's implementation. */}
    <Article article={article} capabilities={ClientCapabilities.bind(
        ClientCapabilities.under(newsClientCapabilities, 'visibility'),
        {
            implementationParams: { id: 1 },
            authorizerData: { readDoubleLevelMatrix: entry, updateRegularLevel: entry, updateAdminLevel: entry },
        },
    )} />
    {/* @ts-expect-error The owner's implementation params cannot be left out. */}
    <Article article={article} capabilities={ClientCapabilities.bind(
        ClientCapabilities.under(newsClientCapabilities, 'article'),
        {
            authorizerData: { ...articleData, coverImage: image, sections: sectionsData },
        },
    )} />
    {/* @ts-expect-error The article's where the sections' are asked for. */}
    <ArticleSection articleSection={section} capabilities={newsBound} />
    {/* @ts-expect-error The section's update where an image's is asked for. */}
    <CmsImage cmsImage={article.coverImage} width={500} capability={ClientCapabilities.under(newsSectionsBound, 'update')} />
    {/* @ts-expect-error A capability with nothing bound. */}
    <CmsImage cmsImage={article.coverImage} width={500} capability={newsCapabilities.article.coverImage} />
</>

export const refusedBindings = [
    ClientCapabilities.bind(ClientCapabilities.under(newsClientCapabilities, 'article'), {
        implementationParams: { newsId: 1 },
        // @ts-expect-error The images' authorizers need the linked image's collection too.
        authorizerData: { ...articleData, coverImage: entry, sections: sectionsData },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(newsClientCapabilities, 'article'), {
        implementationParams: { newsId: 1 },
        // @ts-expect-error The sections' authorizers need their data as the article's do.
        authorizerData: { ...articleData, coverImage: image },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(cabinArticleClientCapabilities, 'article'), {
        authorizerData: {
            // @ts-expect-error An authorizer that needs no data is given none.
            update: {},
            coverImage: { linkedImageCollection: null },
            sections: { cmsImage: { linkedImageCollection: null } },
        },
    }),
]
