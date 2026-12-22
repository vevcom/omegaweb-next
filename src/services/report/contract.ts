import { Require } from '@/auth/authorizer/Require'
import { articleContract } from '@/services/cms/articles/contract'
import { articleAuthorizers } from '@/services/cms/articles/auth'
import { defineContract } from '@/services/serviceContract'

const update = Require.permission('REPORT_ADMIN')

export const reportContract = defineContract('report', {
    read: { authorizer: Require.user() },
    article: articleContract.implement({ authorizers: articleAuthorizers(update) }),
})
