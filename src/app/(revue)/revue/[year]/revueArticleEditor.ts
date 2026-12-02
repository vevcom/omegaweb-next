'use client'
import { revueCapabilities } from '@/capabilities/revue/capabilities'
import { implementArticleEditor } from '@/cms/Article/ArticleEditor'

const revueArticleEditor = implementArticleEditor({ capabilities: revueCapabilities.article })

export const RevueArticleEditor = revueArticleEditor.ArticleEditor
