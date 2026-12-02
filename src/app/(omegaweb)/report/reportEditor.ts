'use client'
import { reportCapabilities } from '@/capabilities/report/capabilities'
import { implementArticleEditor } from '@/cms/Article/ArticleEditor'

const reportEditor = implementArticleEditor({ capabilities: reportCapabilities.article })

export const ReportArticleEditor = reportEditor.ArticleEditor
