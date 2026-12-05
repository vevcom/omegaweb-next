'use client'
import { revueFrontpageCapabilities } from '@/capabilities/revue/frontpage/capabilities'
import { implementArticleSubmitters } from '@/cms/Article/ArticleSubmitters'

export const mainRevueInfoArticleSubmitters = implementArticleSubmitters(revueFrontpageCapabilities.mainRevueInfo.article)
