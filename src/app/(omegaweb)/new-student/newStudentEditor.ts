'use client'
import { newStudentCapabilities } from '@/capabilities/newStudent/capabilities'
import { implementArticleEditor } from '@/cms/Article/ArticleEditor'

const newStudentEditor = implementArticleEditor({ capabilities: newStudentCapabilities.article })

export const NewStudentArticleEditor = newStudentEditor.ArticleEditor
