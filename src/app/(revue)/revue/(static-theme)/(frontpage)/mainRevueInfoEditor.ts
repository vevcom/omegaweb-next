'use client'
import { revueFrontpageCapabilities } from '@/capabilities/revue/frontpage/capabilities'
import { implementArticleEditor } from '@/cms/Article/ArticleEditor'

const mainRevueInfoEditor = implementArticleEditor({ capabilities: revueFrontpageCapabilities.mainRevueInfo.article })

export const MainRevueInfoEditor = mainRevueInfoEditor.ArticleEditor
