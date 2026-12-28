import { readDetailsRole } from './oidcRoles/constants'
import { statusParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { requireSecret } from '@/auth/authorizer/RequireSecret'
import { defineContract, defineSubContract } from '@/services/serviceContract'

/** For whoever may ask every entry. */
const everyEntry = Require.oidcRole(readDetailsRole).or().allOf(
    requireSecret({ errorMessage: 'Nøkkelen til statusen er feil eller mangler' })
)

export const statusContract = defineContract('status', {
    /** A wrong key is refused also for what is open, and not taken for none. */
    list: {
        params: statusParamsFieldSchemas.pick({ key: true, hasUser: true }),
        authorizer: Require
            .custom<{ provided: string | null }>(({ provided }) => provided === null)
            .filter(() => ({ mayAskRestricted: false }))
            .or().allOf(everyEntry),
    },
    /** To whoever may not ask it, an entry that is not there and one that is are refused alike. */
    read: {
        params: statusParamsFieldSchemas.pick({ key: true, hasUser: true, name: true }),
        authorizer: Require
            .custom<{ provided: string | null, isOpen: boolean }>(({ provided, isOpen }) => provided === null && isOpen)
            .filter(() => ({ mayAskRestricted: false }))
            .or().allOf(everyEntry),
    },
})

export const statusInternalContract = defineSubContract('statusInternal', {
    recordWorkerHeartbeat: {},
})
