import '@ow-server-only'
import { revueFrontpageContract } from './contract'
import { implementSpecialArticle } from '@/cms/articles/implement'
import { defineOperation } from '@/services/serviceOperation'

const mainRevueInfo = implementSpecialArticle(revueFrontpageContract.mainRevueInfo.article, { special: 'MAIN_REVUE_INFO' })

export const revueFrontpageOperations = {
    mainRevueInfo: {
        read: defineOperation(revueFrontpageContract.mainRevueInfo.read, {
            read: false,
            operation: () => mainRevueInfo.internal.read.internalCall({}),
        }),
        article: mainRevueInfo,
    },
} as const
