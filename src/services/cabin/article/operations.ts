import '@ow-server-only'
import { cabinArticleContract } from './contract'
import { implementSpecialArticle } from '@/cms/articles/implement'
import { defineOperation } from '@/services/serviceOperation'

const article = implementSpecialArticle(cabinArticleContract.article, { special: 'CABIN_PAGE' })

export const cabinArticleOperations = {
    read: defineOperation(cabinArticleContract.read, {
        read: false,
        operation: () => article.internal.read.internalCall({}),
    }),
    article,
} as const
