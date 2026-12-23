import '@ow-server-only'
import { userCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { userOperations } from '@/services/users/operations'
import { vevenMailAddressOperations } from '@/services/users/vevenMailAddress'

export const userServerCapabilities = ServerCapabilities.from(userCapabilities, {
    ...userOperations,
    vevenMailAddress: vevenMailAddressOperations,
    search: userOperations.search(),
})
