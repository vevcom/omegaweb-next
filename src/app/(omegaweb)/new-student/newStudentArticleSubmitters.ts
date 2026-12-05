'use client'
import { newStudentCapabilities } from '@/capabilities/newStudent/capabilities'
import { implementArticleSubmitters } from '@/cms/Article/ArticleSubmitters'

export const newStudentArticleSubmitters = implementArticleSubmitters(newStudentCapabilities.article)
