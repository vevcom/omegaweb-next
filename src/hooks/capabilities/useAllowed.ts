import { authorizerDecided } from './decidedCapability'
import { walked } from '@/lib/capabilities/bound'
import { useSession } from '@/auth/session/useSession'
import { AuthResult } from '@/auth/authorizer/AuthResult'
import { Session } from '@/auth/session/Session'
import type {
    BoundData,
    EntryOf,
    NoEntry,
    OwnerValues,
    StillToBind,
    UnboundOfBound,
    WhatOfBound,
} from '@/lib/capabilities/bound'
import type { AuthResultAny } from '@/auth/authorizer/AuthResult'
import type { AllowedCapabilities } from '@/auth/authorizer/capabilities'
import type { AnySession } from '@/auth/session/Session'
import type { AnyEntryAuthorizer } from '@/services/serviceContract'

/**
 * What the user signed in is allowed, as `render` of a `serverPage` is given it: the result of each client capability,
 * under the same key, read as `allowed.update.authorized` where it is used. Each is given with its authorizer data
 * bound, by `ClientCapabilities.under` and `ClientCapabilities.bind`, and its params may be still to bind. `null` under a
 * key says the data of its authorizer is not there, such as the id of a visitor, and is refused. While the session
 * loads each is refused.
 */
export default function useAllowed<Capabilities extends Decidable<Capabilities>>(
    capabilities: Capabilities,
): AllowedCapabilities<Extract<keyof Capabilities, string>> {
    const session = useSession()
    return session.loading ? noneAllowed(capabilities) : allowedFor(session.session, capabilities)
}

/** The same for a session other than the browser's, such as that of a visitor. */
export function allowedFor<Capabilities extends Decidable<Capabilities>>(
    session: AnySession,
    capabilities: Capabilities,
): AllowedCapabilities<Extract<keyof Capabilities, string>>
export function allowedFor(
    session: AnySession,
    capabilities: Record<string, BoundData | null>,
): AllowedCapabilities<string> {
    return Object.fromEntries(Object.entries(capabilities).map(([key, given]) => {
        if (given === null) return [key, refusedTo(session)]
        const { capability, owner } = walked<{
            capability: { readonly authorizer: AnyEntryAuthorizer },
            owner: OwnerValues,
        }>(given, { withForm: false })
        return [key, authorizerDecided(session, capability, owner.authorizerData)]
    }))
}

/** Each key with the client capability of an entry whose authorizer data is bound, or `null`. */
type Decidable<Capabilities> = { [Key in keyof Capabilities]: DecidableOf<Capabilities[Key]> }

type DecidableOf<Capability> = Capability extends null
    ? null
    : [EntryOf<WhatOfBound<Capability>>] extends [never]
        ? NoEntry
        : 'authorizerData' extends keyof UnboundOfBound<Capability>
            ? StillToBind<'authorizerData', 'ClientCapabilities.bind'>
            : Capability

function noneAllowed<Capabilities extends object>(
    capabilities: Capabilities,
): AllowedCapabilities<Extract<keyof Capabilities, string>>
function noneAllowed(capabilities: object): AllowedCapabilities<string> {
    return Object.fromEntries(Object.keys(capabilities).map(key => [key, refusedTo(Session.empty())]))
}

function refusedTo(session: AnySession): AuthResultAny {
    return new AuthResult(session, false, undefined)
}
