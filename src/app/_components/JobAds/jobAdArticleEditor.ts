'use client'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { implementArticleEditor } from '@/cms/Article/ArticleEditor'

const jobAdArticleEditor = implementArticleEditor({ capabilities: jobAdCapabilities.article })

export const JobAdArticleEditor = jobAdArticleEditor.ArticleEditor
