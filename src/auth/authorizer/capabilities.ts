import { AuthResult } from '@/auth/authorizer/AuthResult'
import type { Authorizer, UserRequiredOutOpt } from '@/auth/authorizer/Authorizer'
import type { AuthResultAny, AuthResultTypeAny } from '@/auth/authorizer/AuthResult'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Rule, RuleData } from '@/services/serviceContract'

export type CapabilityAuthorizer = Authorizer<UserRequiredOutOpt, object | undefined>

/** Refuses, with the status the session gives, as a rule that needs a user does a visitor. */
const refused: Authorizer = {
    auth: session => new AuthResult(session, false, undefined),
}

/** A capability is named for what it allows: `canEdit`, `canDestroy`, `canReadRegistrations`, ... */
export type CapabilityKey = `can${string}`

/**
 * A capability with the data its rule needs, as `useCapability` takes it: `authorizerData` is
 * required when the rule needs data and refused when it needs none. `null` says the data is not
 * there, such as the id of a user on a page a visitor opens, and the capability is then refused.
 * Params and implementation params are refused, since only the rule is decided here.
 */
export type CapabilityRequest<EntryRule extends Rule> =
    & {
        capability: { readonly authorizer: EntryRule },
        params?: never,
        implementationParams?: never,
    }
    & ([keyof RuleData<EntryRule>] extends [never]
        ? { authorizerData?: undefined }
        : { authorizerData: RuleData<EntryRule> | null })

/** A capability request of any rule, which is not checked against its rule. */
export type AnyCapabilityRequest = {
    capability: { readonly authorizer: Rule },
    authorizerData?: object | null,
}

/**
 * What `Request` must be to be a request of its own capability: the request of that capability's
 * rule. A union of requests is checked member by member, as a list of several capabilities is.
 */
export type CapabilityRequestOf<Request> =
    Request extends { capability: { readonly authorizer: infer EntryRule extends Rule } }
        ? CapabilityRequest<EntryRule>
        : never

/**
 * What a set of capabilities is declared with, keyed by what each allows: a capability with the
 * data its rule needs, or a bare rule for a service not in the contract form. Used as the
 * constraint of the generic that holds them (`Authorizers extends CapabilityAuthorizers<Authorizers>`),
 * so a key that does not start with `can` is a type error, and so is a capability given other
 * data than its own rule needs.
 */
export type CapabilityAuthorizers<Authorizers> = {
    [Key in keyof Authorizers]: Key extends CapabilityKey
        ? Authorizers[Key] extends { capability: unknown }
            ? CapabilityRequestOf<Authorizers[Key]>
            : CapabilityAuthorizer
        : never
}

/**
 * What the current user may do: the AuthResult of each authorizer, under the same key. This is
 * what server components take, as one `capabilities` prop they read without destructuring -
 * `capabilities.canEdit.authorized` - so the rule behind each ability stays visible at the use.
 *
 * @example
 * type PropTypes = {
 *     article: ExpandedArticle,
 *     capabilities: Capabilities<'canEdit'>,
 * }
 */
export type Capabilities<Keys extends CapabilityKey> = Record<Keys, AuthResultAny>

/**
 * Capabilities as plain objects, which is how they cross into a client component that gets them
 * from the server rather than running the authorizers itself - see {@link capabilitiesToJsObject}.
 */
export type CapabilitiesJsObject<Keys extends CapabilityKey> = Record<Keys, AuthResultTypeAny>

/**
 * Decides each capability, or runs each rule, against the session. `serverPage` and `serverLayout`
 * do this for the capabilities of a page; a server component that renders a list calls it per item.
 *
 * @example
 * <Locker capabilities={runCapabilities(session, {
 *     canUpdate: { capability: lockerCapabilities.update, authorizerData: { userId: locker.ownerId } },
 *     canDestroy: lockerAuth.destroy,
 * })} />
 */
export function runCapabilities<Authorizers extends CapabilityAuthorizers<Authorizers>>(
    session: SessionMaybeUser,
    authorizers: Authorizers,
): Capabilities<Extract<keyof Authorizers, CapabilityKey>> {
    return Object.fromEntries(
        Object.entries<CapabilityAuthorizer | AnyCapabilityRequest>(authorizers).map(([capability, declared]) => [
            capability,
            ruleOf(declared).auth(session),
        ])
    ) as Capabilities<Extract<keyof Authorizers, CapabilityKey>>
}

/**
 * The rule of a capability given the data it needs, for a request whose types the caller has
 * already checked. It is what reads a capability's rule, for `runCapabilities`, the hooks of the
 * form and the nav, and ESLint refuses importing it anywhere else, since it checks nothing.
 */
export function ruleOfRequest(request: AnyCapabilityRequest): Authorizer {
    if (request.authorizerData === null) return refused
    return request.capability.authorizer.data(request.authorizerData ?? {})
}

/**
 * The plain-object form of capabilities, for passing them to a client component. An AuthResult
 * is a class instance, which cannot cross the server/client boundary as it is.
 */
export function capabilitiesToJsObject<Keys extends CapabilityKey>(
    capabilities: Capabilities<Keys>,
): CapabilitiesJsObject<Keys> {
    return Object.fromEntries(
        Object.entries<AuthResultAny>(capabilities).map(([capability, result]) => [
            capability,
            result.toJsObject(),
        ])
    ) as CapabilitiesJsObject<Keys>
}

function ruleOf(declared: CapabilityAuthorizer | AnyCapabilityRequest): CapabilityAuthorizer {
    return 'capability' in declared ? ruleOfRequest(declared) : declared
}
