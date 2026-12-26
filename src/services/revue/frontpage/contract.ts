import { revueFrontpageAuth } from './auth'
import { articleContract } from '@/services/cms/articles/contract'
import { articleAuthorizers } from '@/services/cms/articles/auth'
import { defineContract } from '@/services/serviceContract'

const { read, update } = revueFrontpageAuth.mainRevueInfo

export const revueFrontpageContract = defineContract('revueFrontpage', {
    mainRevueInfo: {
        read: { authorizer: read },
        article: articleContract.implement({ authorizers: articleAuthorizers(update) }),
    },
})
