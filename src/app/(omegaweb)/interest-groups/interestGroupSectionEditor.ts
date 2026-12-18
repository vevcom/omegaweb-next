'use client'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { implementArticleSectionEditor } from '@/cms/ArticleSection/ArticleSectionEditor'

const interestGroupSectionEditor = implementArticleSectionEditor({ capabilities: interestGroupCapabilities.articleSection })

export const InterestGroupSectionEditor = interestGroupSectionEditor.ArticleSectionEditor
