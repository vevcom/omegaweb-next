'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { implementArticleSubmitters } from '@/cms/Article/ArticleSubmitters'

export const committeeArticleSubmitters = implementArticleSubmitters(committeeCapabilities.article)
