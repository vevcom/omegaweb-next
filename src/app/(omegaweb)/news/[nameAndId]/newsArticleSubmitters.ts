'use client'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { implementArticleSubmitters } from '@/cms/Article/ArticleSubmitters'

export const newsArticleSubmitters = implementArticleSubmitters(newsCapabilities.article)
