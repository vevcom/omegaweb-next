'use client'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import { implementArticleSubmitters } from '@/cms/Article/ArticleSubmitters'

export const articleCategoryArticleSubmitters = implementArticleSubmitters(articleCategoryCapabilities.article)
