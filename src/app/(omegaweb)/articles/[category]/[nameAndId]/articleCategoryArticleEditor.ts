'use client'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import { implementArticleEditor } from '@/cms/Article/ArticleEditor'

const articleCategoryArticleEditor = implementArticleEditor({ capabilities: articleCategoryCapabilities.article })

export const ArticleCategoryArticleEditor = articleCategoryArticleEditor.ArticleEditor
