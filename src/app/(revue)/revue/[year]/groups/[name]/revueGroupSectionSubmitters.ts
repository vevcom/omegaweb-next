'use client'
import { revueGroupCapabilities } from '@/capabilities/revue/groups/capabilities'
import { implementArticleSectionSubmitters } from '@/cms/ArticleSection/ArticleSectionSubmitters'

export const revueGroupSectionSubmitters = implementArticleSectionSubmitters(revueGroupCapabilities.articleSection)
