'use client'
import { reportCapabilities } from '@/capabilities/report/capabilities'
import { implementArticleSubmitters } from '@/cms/Article/ArticleSubmitters'

export const reportArticleSubmitters = implementArticleSubmitters(reportCapabilities.article)
