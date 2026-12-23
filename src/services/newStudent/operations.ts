import '@ow-server-only'
import { newStudentContract } from './contract'
import { implementSpecialArticle } from '@/cms/articles/implement'
import { defineOperation } from '@/services/serviceOperation'

const article = implementSpecialArticle(newStudentContract.article, { special: 'NEW_STUDENT_PAGE' })

export const newStudentOperations = {
    read: defineOperation(newStudentContract.read, { read: false, operation: () => article.internal.read.internalCall({}) }),
    article,
} as const
