import { implementArticleSubmitters } from '@/components/Cms/Article/ArticleSubmitters'
import { implementArticleSectionSubmitters } from '@/components/Cms/ArticleSection/ArticleSectionSubmitters'
import Article from '@/components/Cms/Article/Article'
import ArticleSection from '@/components/Cms/ArticleSection/ArticleSection'
import CmsImage from '@/components/Cms/CmsImage/CmsImage'
import { Form } from '@/components/Form/Declared/Form'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { cabinArticleCapabilities } from '@/capabilities/cabin/article/capabilities'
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
const adminImage = cmsImageAuth.updateRule(admin)
const articleId = z.object({ ownerId: z.number() })
const sectionRules = {
    update: admin,
    addPart: admin,
    removePart: admin,
    cmsParagraph: admin,
    cmsImage: adminImage,
    cmsLink: admin,
}
const articleRules = {
    update: admin,
    addSection: admin,
    reorderSections: admin,
    coverImage: adminImage,
    sections: sectionRules,
}
const owner = defineContract('articleTestOwner', {
    read: { authorizer: Require.nothing() },
    article: articleContract.implement({ implementationParams: articleId, authorizers: articleRules }),
    sections: articleSectionContract.implement({ implementationParams: articleId, authorizers: sectionRules }),
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: articleId,
        authorizers: { readDoubleLevelMatrix: admin, updateRegularLevel: admin, updateAdminLevel: admin },
    }),
})
const options = { maxNameLength: 30, ownedArticles: () => [], ruleData: () => ({}) }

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
        authorizers: { ...articleRules, coverImage: admin },
    }),
})
const looseSectionImage = defineContract('articleTestLooseSectionImage', {
    article: articleContract.implement({
        implementationParams: articleId,
        authorizers: { ...articleRules, sections: { ...sectionRules, cmsImage: admin } },
    }),
})
// @ts-expect-error A cover image's rule that does not ask for the linked image's collection.
implementArticleOperations(looseCover.article, options)
// @ts-expect-error A section image's rule that does not ask for the linked image's collection.
implementArticleOperations(looseSectionImage.article, options)

const special = defineContract('specialArticleTestOwner', {
    read: { authorizer: Require.nothing() },
    article: articleContract.implement({ authorizers: { ...articleRules, update: Require.permission('CABIN_ADMIN') } }),
    sections: articleSectionContract.implement({ authorizers: sectionRules }),
})

implementSpecialArticle(special.article, { special: 'CABIN_PAGE' })
// @ts-expect-error The owner's whole contract.
implementSpecialArticle(special, { special: 'CABIN_PAGE' })
// @ts-expect-error The implementation of the sections' sub-contract, which holds no article.
implementSpecialArticle(special.sections, { special: 'CABIN_PAGE' })

const looseSpecial = defineContract('specialArticleTestLooseSectionImage', {
    article: articleContract.implement({ authorizers: { ...articleRules, sections: { ...sectionRules, cmsImage: admin } } }),
})
// @ts-expect-error A section image's rule that does not ask for the linked image's collection.
implementSpecialArticle(looseSpecial.article, { special: 'CABIN_PAGE' })

// The operations of an owner's sections outside any article, from its implementation of the sections' sub-contract.

const sectionOptions = { ownedSections: () => [], ruleData: () => ({}) }
implementArticleSectionOperations(owner.sections, sectionOptions)
// The sections an article holds are the same sub-contract's.
implementArticleSectionOperations(owner.article.sections, sectionOptions)
// @ts-expect-error The implementation of the article, which holds the sections.
implementArticleSectionOperations(owner.article, sectionOptions)
// @ts-expect-error The implementation of another sub-contract.
implementArticleSectionOperations(owner.visibility, sectionOptions)
// @ts-expect-error A section image's rule that does not ask for the linked image's collection.
implementArticleSectionOperations(looseSectionImage.article.sections, sectionOptions)

// The submitters, from the capabilities of the owner's implementation alone, in their shape.

const newsArticle = implementArticleSubmitters(newsCapabilities.article)
const cabinArticle = implementArticleSubmitters(cabinArticleCapabilities.article)
// @ts-expect-error The owner's whole capabilities.
implementArticleSubmitters(newsCapabilities)
// @ts-expect-error The capabilities of another sub-contract's implementation.
implementArticleSubmitters(newsCapabilities.visibility)

const newsSections = implementArticleSectionSubmitters(newsCapabilities.article.sections)
// @ts-expect-error The capabilities of the article, which holds the sections.
implementArticleSectionSubmitters(newsCapabilities.article)
// @ts-expect-error The capabilities of another sub-contract's implementation.
implementArticleSectionSubmitters(newsCapabilities.visibility)

// Bound with the owner's values, the rule data grouped as the submitters are, for the rules that need data.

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
const newsBound = Form.boundSubmitters(newsArticle, {
    implementationParams: { newsId: 1 },
    authorizerData: { ...articleData, coverImage: image, sections: sectionsData },
})
const cabinBound = Form.boundSubmitters(cabinArticle, {
    authorizerData: {
        coverImage: { linkedImageCollection: null },
        sections: { cmsImage: { linkedImageCollection: null } },
    },
})

const newsSectionsBound = Form.under(newsBound, 'sections')

export const taken = <>
    <Article article={article} submitters={newsBound} />
    <Article article={article} submitters={cabinBound} />
    <ArticleSection articleSection={section} submitters={Form.under(newsBound, 'sections')} />
    <ArticleSection
        articleSection={section}
        submitters={Form.boundSubmitters(newsSections, {
            implementationParams: { newsId: 1 },
            authorizerData: sectionsData,
        })}
    />
    <CmsImage cmsImage={article.coverImage} width={500} submitter={Form.under(newsBound, 'coverImage')} />
</>

export const refused = <>
    {/* @ts-expect-error An article is given its owner's submitters. */}
    <Article article={article} />
    {/* @ts-expect-error The sections' submitters where the article's are asked for. */}
    <Article article={article} submitters={Form.under(newsBound, 'sections')} />
    {/* @ts-expect-error The article's where the sections' are asked for. */}
    <ArticleSection articleSection={section} submitters={newsBound} />
    {/* @ts-expect-error The section's update where an image's is asked for. */}
    <CmsImage cmsImage={article.coverImage} width={500} submitter={Form.under(newsSectionsBound, 'update')} />
    {/* @ts-expect-error A submitter with nothing bound. */}
    <CmsImage cmsImage={article.coverImage} width={500} submitter={newsArticle.coverImage} />
</>

export const refusedBindings = [
    // @ts-expect-error The implementation params of the owner cannot be left out.
    Form.boundSubmitters(newsArticle, {
        authorizerData: { ...articleData, coverImage: image, sections: sectionsData },
    }),
    Form.boundSubmitters(newsArticle, {
        implementationParams: { newsId: 1 },
        // @ts-expect-error The images' rules need the linked image's collection too.
        authorizerData: { ...articleData, coverImage: entry, sections: sectionsData },
    }),
    Form.boundSubmitters(newsArticle, {
        implementationParams: { newsId: 1 },
        // @ts-expect-error The sections' rules need their data as the article's do.
        authorizerData: { ...articleData, coverImage: image },
    }),
    Form.boundSubmitters(cabinArticle, {
        authorizerData: {
            // @ts-expect-error A rule that needs no data is given none.
            update: {},
            coverImage: { linkedImageCollection: null },
            sections: { cmsImage: { linkedImageCollection: null } },
        },
    }),
]
