'use client'
import { articleCategoryVisibility } from './articleCategoryVisibility'
import { Form } from '@/components/Form/Declared/Form'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import type { AppHref } from '@/lib/sites/href'

export const { Submitter: CreateArticleCategorySubmitter, Field: CreateArticleCategoryField } = Form.Submitter({
    capability: articleCategoryCapabilities.create,
    kinds: articleCategoryVisibility.kinds,
})

export const {
    Submitter: UpdateArticleCategorySubmitter,
    Field: UpdateArticleCategoryField,
    Step: UpdateArticleCategoryStep,
} = Form.Submitter({
    capability: articleCategoryCapabilities.update,
})

export const { Submitter: DestroyArticleCategorySubmitter } = Form.Submitter({
    capability: articleCategoryCapabilities.destroy,
    navigateOnSuccess: (saved, articlesHref: AppHref) => articlesHref,
})

export const { Submitter: AddArticleToCategorySubmitter } = Form.Submitter({
    capability: articleCategoryCapabilities.addArticleToCategory,
})

export const {
    Submitter: RemoveArticleFromCategorySubmitter,
    Step: RemoveArticleFromCategoryStep,
} = Form.Submitter({
    capability: articleCategoryCapabilities.removeArticleFromCategory,
})
