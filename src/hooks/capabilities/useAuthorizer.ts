import { useAuthorizerDecided } from './decidedCapability'
import type { AuthResult } from '@/auth/authorizer/AuthResult'
import type { UserGuaranteeOption } from '@/auth/session/Session'
import type { AnyCapabilityRequest, CapabilityRequest } from '@/auth/authorizer/capabilities'
import type { AnyEntryAuthorizer } from '@/services/serviceContract'

/**
 * The authorizer of a capability, given the data it needs, decided for the session of the browser. While
 * the session loads it is refused.
 */
function useAuthorizer<EntryAuthorizer extends AnyEntryAuthorizer>(
    given: CapabilityRequest<EntryAuthorizer>
): AuthResult<UserGuaranteeOption, boolean, object | undefined>
function useAuthorizer(
    given: AnyCapabilityRequest
): AuthResult<UserGuaranteeOption, boolean, object | undefined> {
    return useAuthorizerDecided(given.capability, given.authorizerData)
}

export default useAuthorizer
