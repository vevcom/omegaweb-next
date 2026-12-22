import { Require } from '@/auth/authorizer/Require'
import { articleContract } from '@/services/cms/articles/contract'
import { articleAuthorizers } from '@/services/cms/articles/auth'
import { defineContract } from '@/services/serviceContract'

const update = Require.permission('NEW_STUDENT_ADMIN')

export const newStudentContract = defineContract('newStudent', {
    read: { authorizer: Require.nothing() },
    article: articleContract.implement({ authorizers: articleAuthorizers(update) }),
})
