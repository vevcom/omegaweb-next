'use client'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { implementArticleEditor } from '@/cms/Article/ArticleEditor'

const newsArticleEditor = implementArticleEditor({ capabilities: newsCapabilities })

export const NewsArticleEditor = newsArticleEditor.ArticleEditor
