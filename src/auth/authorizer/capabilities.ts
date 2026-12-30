import { AuthResult } from '@/auth/authorizer/AuthResult'
import type { Authorizer } from '@/auth/authorizer/Authorizer'
import type { AuthResultAny, AuthResultTypeAny } from '@/auth/authorizer/AuthResult'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Marked, AnyEntryAuthorizer, EntryAuthorizerData } from '@/services/serviceContract'

/** Refuses, with the status the session gives, as an authorizer that needs a user does a visitor. */
const refused: Authorizer = {
    auth: session => new AuthResult(session, false, undefined),
}

/**
 * A capability with the data its authorizer needs, as a key of a page's `capabilities` takes it:
 * `authorizerData` is required when the authorizer needs data and refused when it needs none.
 * `null` says the data is not there, such as the id of a user on a page a visitor opens, and the
 * capability is then refused.
 * Params and implementation params are refused, since only the authorizer is decided here.
 */
export type CapabilityRequest<EntryAuthorizer extends AnyEntryAuthorizer> =
    & {
        capability: { readonly authorizer: EntryAuthorizer } & Marked<unknown>,
        params?: never,
        implementationParams?: never,
    }
    & ([keyof EntryAuthorizerData<EntryAuthorizer>] extends [never]
        ? { authorizerData?: undefined }
        : { authorizerData: EntryAuthorizerData<EntryAuthorizer> | null })

/** A capability request of any authorizer, which is not checked against its authorizer. */
export type AnyCapabilityRequest = {
    capability: { readonly authorizer: AnyEntryAuthorizer },
    authorizerData?: object | null,
}

/**
 * What `Request` must be to be a request of its own capability: the request of that capability's
 * authorizer. A union of requests is checked member by member, as a list of several capabilities is.
 */
export type CapabilityRequestOf<Request> =
    Request extends { capability: { readonly authorizer: infer EntryAuthorizer extends AnyEntryAuthorizer } }
        ? CapabilityRequest<EntryAuthorizer>
        : never

/**
 * What a set of capabilities is declared with, keyed by what each allows, as `update` or
 * `readRegistrations`: a capability with the data its authorizer needs. Used as the constraint of the
 * generic that holds them (`Authorizers extends CapabilityAuthorizers<Authorizers>`), so a capability
 * given other data than its own authorizer needs is a type error.
 */
export type CapabilityAuthorizers<Authorizers> = {
    [Key in keyof Authorizers]: Authorizers[Key] extends { capability: unknown }
        ? CapabilityRequestOf<Authorizers[Key]>
        : never
}

/**
 * What the current user is allowed: the AuthResult of each capability a page or a component
 * declared, under the same key, which holds the verdict and no action. This is what server components
 * take, as one `allowed` prop they read without destructuring, `allowed.update.authorized`, so the
 * authorizer behind each stays visible at the use.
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
 * them from the server rather than running the authorizers itself - see {@link allowedToJsObject}.
 */
export type AllowedCapabilitiesJsObject<Keys extends string> = Record<Keys, AuthResultTypeAny>

/**
 * Decides each capability against the session. `serverPage` and `serverLayout`
 * do this for the capabilities of a page; a server component that renders a list calls it per item.
 *
 * @example
 * <Locker allowed={runCapabilities(session, {
 *     update: { capability: lockerCapabilities.update, authorizerData: { userId: locker.ownerId } },
 *     destroy: { capability: lockerCapabilities.destroy },
 * })} />
 */
export function runCapabilities<Authorizers extends CapabilityAuthorizers<Authorizers>>(
    session: SessionMaybeUser,
    authorizers: Authorizers,
): AllowedCapabilities<Extract<keyof Authorizers, string>>
export function runCapabilities(
    session: SessionMaybeUser,
    authorizers: Record<string, AnyCapabilityRequest>,
): AllowedCapabilities<string> {
    return Object.fromEntries(
        Object.entries(authorizers).map(([key, declared]) => [key, verdictOf(session, declared)])
    )
}

/**
 * Decides one capability against the session, as `runCapabilities` decides each of several, for what a page reads or
 * leaves out by one capability alone.
 *
 * @example
 * const studyProgrammes = runCapability(session, { capability: studyProgrammeCapabilities.readMany }).authorized
 *     ? await studyProgrammeOperations.readMany({})
 *     : []
 */
export function runCapability<EntryAuthorizer extends AnyEntryAuthorizer>(
    session: SessionMaybeUser,
    request: CapabilityRequest<EntryAuthorizer>,
): AuthResultAny
export function runCapability(session: SessionMaybeUser, request: AnyCapabilityRequest): AuthResultAny {
    return verdictOf(session, request)
}

function verdictOf(session: SessionMaybeUser, request: AnyCapabilityRequest) {
    return authorizerOfRequest(request).auth(session)
}

/**
 * The authorizer of a capability given the data it needs, for a request whose types the caller has
 * already checked. It is what reads a capability's authorizer, for `runCapability`, `runCapabilities`, the
 * hooks of the form and the nav, and ESLint refuses importing it anywhere else, since it checks nothing.
 */
export function authorizerOfRequest(request: AnyCapabilityRequest): Authorizer {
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
