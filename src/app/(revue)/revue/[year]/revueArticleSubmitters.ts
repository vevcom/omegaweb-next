'use client'
import { revueCapabilities } from '@/capabilities/revue/capabilities'
import { implementArticleSubmitters } from '@/cms/Article/ArticleSubmitters'

export const revueArticleSubmitters = implementArticleSubmitters(revueCapabilities.article)
