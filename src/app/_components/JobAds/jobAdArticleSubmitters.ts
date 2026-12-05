'use client'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { implementArticleSubmitters } from '@/cms/Article/ArticleSubmitters'

export const jobAdArticleSubmitters = implementArticleSubmitters(jobAdCapabilities.article)
