import { apiHandler } from '@/api/apiHandler'
import { userOperations } from '@/services/users/operations'

export const GET = apiHandler.apiKey({
    serviceOperation: userOperations.readProfile,
    params: (rawparams: {username: string}) => ({ username: rawparams.username })
})

export const PATCH = apiHandler.apiKey({
    serviceOperation: userOperations.update,
    params: (rawparams: { username: string }) => ({ username: rawparams.username })
})
