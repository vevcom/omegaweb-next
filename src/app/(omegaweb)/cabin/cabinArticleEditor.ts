'use client'
import { cabinArticleCapabilities } from '@/capabilities/cabin/article/capabilities'
import { implementArticleEditor } from '@/cms/Article/ArticleEditor'

const cabinArticleEditor = implementArticleEditor({ capabilities: cabinArticleCapabilities.article })

export const CabinArticleEditor = cabinArticleEditor.ArticleEditor
