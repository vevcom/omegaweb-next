'use client'
import { cabinArticleCapabilities } from '@/capabilities/cabin/article/capabilities'
import { implementArticleSubmitters } from '@/cms/Article/ArticleSubmitters'

export const cabinArticleSubmitters = implementArticleSubmitters(cabinArticleCapabilities.article)
