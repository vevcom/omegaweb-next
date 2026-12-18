import { useRuleDecided } from './useCapability'
import type { AuthResult } from '@/auth/authorizer/AuthResult'
import type { UserGuaranteeOption } from '@/auth/session/Session'
import type { AnyCapabilityRequest, CapabilityRequest } from '@/auth/authorizer/capabilities'
import type { Rule } from '@/services/serviceContract'

/**
 * The rule of a capability, given the data it needs, decided for the session of the browser. While
 * the session loads it is refused.
 */
function useAuthorizer<EntryRule extends Rule>(
    given: CapabilityRequest<EntryRule>
): AuthResult<UserGuaranteeOption, boolean, object | undefined>
function useAuthorizer(
    given: AnyCapabilityRequest
): AuthResult<UserGuaranteeOption, boolean, object | undefined> {
    return useRuleDecided(given.capability, given.authorizerData)
}

export default useAuthorizer
