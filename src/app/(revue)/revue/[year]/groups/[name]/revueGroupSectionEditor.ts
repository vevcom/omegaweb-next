'use client'
import { revueGroupCapabilities } from '@/capabilities/revue/groups/capabilities'
import { implementArticleSectionEditor } from '@/cms/ArticleSection/ArticleSectionEditor'

const revueGroupSectionEditor = implementArticleSectionEditor({ capabilities: revueGroupCapabilities.articleSection })

export const RevueGroupSectionEditor = revueGroupSectionEditor.ArticleSectionEditor
