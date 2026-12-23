import '@ow-server-only'
import { reportContract } from './contract'
import { implementSpecialArticle } from '@/cms/articles/implement'
import { defineOperation } from '@/services/serviceOperation'

const article = implementSpecialArticle(reportContract.article, { special: 'REPORT_PAGE' })

export const reportOperations = {
    read: defineOperation(reportContract.read, { read: false, operation: () => article.internal.read.internalCall({}) }),
    article,
} as const
