import { implementArticleEditor } from '@/components/Cms/Article/ArticleEditor'
import { implementArticleSectionEditor } from '@/components/Cms/ArticleSection/ArticleSectionEditor'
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

// The editors, from the capabilities of the owner's implementation alone.

implementArticleEditor({ capabilities: newsCapabilities.article })
implementArticleEditor({ capabilities: cabinArticleCapabilities.article })
// @ts-expect-error The owner's whole capabilities.
implementArticleEditor({ capabilities: newsCapabilities })
// @ts-expect-error The capabilities of another sub-contract's implementation.
implementArticleEditor({ capabilities: newsCapabilities.visibility })

implementArticleSectionEditor({ capabilities: newsCapabilities.article.sections })
// @ts-expect-error The capabilities of the article, which holds the sections.
implementArticleSectionEditor({ capabilities: newsCapabilities.article })
// @ts-expect-error The capabilities of another sub-contract's implementation.
implementArticleSectionEditor({ capabilities: newsCapabilities.visibility })
