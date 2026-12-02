'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { implementArticleEditor } from '@/cms/Article/ArticleEditor'

const committeeArticleEditor = implementArticleEditor({ capabilities: committeeCapabilities.article })

export const CommitteeArticleEditor = committeeArticleEditor.ArticleEditor
