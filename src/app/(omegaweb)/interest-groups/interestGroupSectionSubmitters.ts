'use client'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { implementArticleSectionSubmitters } from '@/cms/ArticleSection/ArticleSectionSubmitters'

export const interestGroupSectionSubmitters = implementArticleSectionSubmitters(interestGroupCapabilities.articleSection)
