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
 * What a set of capabilities is declared with, keyed by what each allows, as `update` or
 * `readRegistrations`: a capability with the data its rule needs, or a bare rule for a service not in
 * the contract form. Used as the constraint of the generic that holds them
 * (`Authorizers extends CapabilityAuthorizers<Authorizers>`), so a capability given other data than its
 * own rule needs is a type error.
 */
export type CapabilityAuthorizers<Authorizers> = {
    [Key in keyof Authorizers]: Authorizers[Key] extends { capability: unknown }
        ? CapabilityRequestOf<Authorizers[Key]>
        : CapabilityAuthorizer
}

/**
 * What the current user is allowed: the AuthResult of each capability a page or a component
 * declared, under the same key, which holds the verdict and no action. A capability decided in the
 * browser is a `DecidedCapability`, as `useCapability` gives it, and those a page decided on the
 * server are its `AllowedCapabilities`. This is what server components take, as one `allowed` prop
 * they read without destructuring, `allowed.update.authorized`, so the rule behind each stays visible
 * at the use.
 *
 * @example
 * type PropTypes = {
 *     article: ExpandedArticle,
 *     allowed: AllowedCapabilities<'edit'>,
 * }
 */
export type AllowedCapabilities<Keys extends string> = Record<Keys, AuthResultAny>

/**
 * Allowed capabilities as plain objects, which is how they cross into a client component that gets
 * them from the server rather than running the rules itself - see {@link allowedToJsObject}.
 */
export type AllowedCapabilitiesJsObject<Keys extends string> = Record<Keys, AuthResultTypeAny>

/**
 * Decides each capability, or runs each rule, against the session. `serverPage` and `serverLayout`
 * do this for the capabilities of a page; a server component that renders a list calls it per item.
 *
 * @example
 * <Locker allowed={runCapabilities(session, {
 *     update: { capability: lockerCapabilities.update, authorizerData: { userId: locker.ownerId } },
 *     destroy: lockerAuth.destroy,
 * })} />
 */
export function runCapabilities<Authorizers extends CapabilityAuthorizers<Authorizers>>(
    session: SessionMaybeUser,
    authorizers: Authorizers,
): AllowedCapabilities<Extract<keyof Authorizers, string>>
export function runCapabilities(
    session: SessionMaybeUser,
    authorizers: Record<string, CapabilityAuthorizer | AnyCapabilityRequest>,
): AllowedCapabilities<string> {
    return Object.fromEntries(
        Object.entries(authorizers).map(([key, declared]) => [key, ruleOf(declared).auth(session)])
    )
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
 * The plain-object form of allowed capabilities, for passing them to a client component. An
 * AuthResult is a class instance, which cannot cross the server/client boundary as it is.
 */
export function allowedToJsObject<Keys extends string>(
    allowed: AllowedCapabilities<Keys>,
): AllowedCapabilitiesJsObject<Keys>
export function allowedToJsObject(allowed: AllowedCapabilities<string>): AllowedCapabilitiesJsObject<string> {
    return Object.fromEntries(Object.entries(allowed).map(([key, result]) => [key, result.toJsObject()]))
}

function ruleOf(declared: CapabilityAuthorizer | AnyCapabilityRequest): CapabilityAuthorizer {
    return 'capability' in declared ? ruleOfRequest(declared) : declared
}
