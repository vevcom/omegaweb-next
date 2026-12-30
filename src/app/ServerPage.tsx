import '@ow-server-only'
import ServiceErrorView from '@/components/ServiceErrorView/ServiceErrorView'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import { Smorekopp } from '@/services/error'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import { signInHref } from '@/pageKits/auth/flowHrefs'
import { authPageKit } from '@/pageKits/auth/kit'
import { authPagesOf } from '@/pageKits/auth/authPagesOf'
import { domainContextOfRequest, redirectToServingDomain, siteRedirect } from '@/app/domainContextOfRequest'
import { paramsOf, searchOf } from '@/lib/routes/routes'
import { notFound, unstable_rethrow as unstableRethrow } from 'next/navigation'
import { cache } from 'react'
import type { ErrorCode } from '@/services/error'
import type { AllowedCapabilities, CapabilityAuthorizers } from '@/auth/authorizer/capabilities'
import type { AnySession } from '@/auth/session/Session'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import type { Awaitable } from '@/lib/awaitable'
import type { ServedOn } from '@/lib/sites/context'
import type { LayoutRoute, PageRoute, RawParams } from '@/lib/routes/routes'

export type SearchParams = Record<string, string | string[] | undefined>

export type ServerPageSession = AnySession

/**
 * The arguments a serverPage operation receives. A page with a `route` has them read and typed by it. Another
 * gets the params encoded, and annotates its operation callback with this to declare their shape:
 * `operation: ({ params }: PageOperationArgs<{ id: string }>) => ...`
 */
export type PageOperationArgs<Params extends object = object, Search = SearchParams> = {
    params: Params,
    searchParams: Search,
    session: ServerPageSession,
}

type PageProps<Params extends object> = {
    params: Promise<Params>,
    searchParams: Promise<SearchParams>,
}

/** The capabilities a page or layout declares, built from its data and the session of the request. */
export type CapabilitiesOf<Data, Authorizers> = (data: Data, session: ServerPageSession) => Authorizers

/** What {@link serverPage} builds a page from. */
export type ServerPageDefinition<Params extends object, Data, Authorizers, Search> = {
    route?: PageRoute<Params, Search>,
    allowUnregistered?: boolean,
    servedOn?: ServedOn,
    operation: (args: PageOperationArgs<Params, Search>) => Awaitable<Data>,
    capabilities?: CapabilitiesOf<Data, Authorizers>,
    metadata?: (data: Data) => Metadata,
    render: (args: {
        data: Data,
        allowed: AllowedOf<Authorizers>,
        session: ServerPageSession,
    }) => Awaitable<ReactNode>,
}

/** What `render` is given: the result of each capability the page declared, under the same key. */
export type AllowedOf<Authorizers> = AllowedCapabilities<Extract<keyof Authorizers, string>>

export function allowedOfPage<Data, Authorizers extends CapabilityAuthorizers<Authorizers>>(
    capabilities: CapabilitiesOf<Data, Authorizers> | undefined,
    data: Data,
    session: ServerPageSession,
): AllowedOf<Authorizers>
export function allowedOfPage<Data>(
    capabilities: CapabilitiesOf<Data, object> | undefined,
    data: Data,
    session: ServerPageSession,
): object {
    if (!capabilities) return {}
    return runCapabilities(session, capabilities(data, session))
}

/**
 * Rethrows everything that should not be handled by rendering an error view:
 * Next.js control-flow errors (redirect/notFound) and non-service errors (which belong
 * in the error boundary - they are bugs, not expected failures). Service errors get their
 * conventional treatment: NOT FOUND renders the not-found page and UNAUTHENTICATED sends
 * the user to login. Every other service error is returned for the caller to display.
 */
export async function handleServiceError(error: unknown): Promise<Smorekopp> {
    const serviceError = serviceErrorOf(error)
    if (serviceError.errorCode === 'NOT FOUND') notFound()
    if (serviceError.errorCode === 'UNAUTHENTICATED') await siteRedirect(await authPathWithCallback('login'))
    return serviceError
}

/**
 * Tells a service error from everything else that can be thrown while loading. Next.js control
 * flow, which is redirect and notFound, and errors that are no service error, which are bugs, are
 * thrown on. A service error is returned for the caller to handle.
 */
export function serviceErrorOf(error: unknown): Smorekopp {
    unstableRethrow(error)
    if (!isServiceError(error)) throw error
    return error
}

// `instanceof` narrows to `Smorekopp<any>`, which eslint's no-unsafe-return refuses to return.
function isServiceError(error: unknown): error is Smorekopp {
    return error instanceof Smorekopp
}

/**
 * Sends a logged-in user who has not finished registering - accepted the terms and chosen a
 * password on /register - there, with the current page as the way back. Users are created at
 * their first Feide login (or imported), and nothing but this check brings them to the form:
 * NextAuth sends a user it created there once, and a user it linked to an imported one never.
 * So every page and layout runs it, except the registration pages themselves (see
 * `allowUnregistered` on {@link serverPage}).
 */
async function redirectUnregistered(session: ServerPageSession) {
    if (session.user && !session.user.acceptedTerms) {
        await siteRedirect(await authPathWithCallback('register'), { servedOn: 'auth-domain' })
    }
}

/**
 * The given auth page of the site the current page belongs to, with the current page as
 * callbackUrl, so the user lands back where they were once they are through it.
 */
async function authPathWithCallback(page: 'login' | 'register') {
    const context = await domainContextOfRequest()
    const pages = authPagesOf(context.site())
    const callbackUrl = context.path
    return page === 'login' ? signInHref(pages, { callbackUrl }) : authPageKit.routes(pages).register.query({ callbackUrl })
}

/**
 * Builds a page (and its generateMetadata) from a data-loading operation and a renderer,
 * replacing the old pattern of calling read *actions* at the top of pages and unwrapping
 * their ActionReturn into a thrown error. The operation callback calls service operations through
 * the server capabilities of their services, which enter them with the session of the request and
 * throw what they throw.
 *
 * Errors from the operation are handled here, not by the Next.js error boundary:
 * a thrown service error renders `ServiceErrorView` in place of the page (except
 * NOT FOUND -> `notFound()` and UNAUTHENTICATED -> redirect to login). Non-service errors
 * still propagate to the error boundary, since they are bugs rather than expected failures.
 * An error thrown by `metadata` or `render` itself is handled the same way - but not one thrown
 * by a server component inside what `render` returns, which only runs after the page has
 * returned.
 *
 * The title returned by `metadata` is also fed to the PageTitle context, so pages built
 * with this never render `PageTitleSetter` themselves.
 *
 * A logged-in user who has not finished registering is sent to /register before the
 * operation runs, so that the form cannot be skipped. Only the registration pages set
 * `allowUnregistered` to let such a user in.
 *
 * A request for the page on a domain that does not serve it is sent on to the one that does, with
 * the same path and query, before anything else runs. A page is served on its site unless it sets
 * `servedOn`.
 *
 * @param route - The page's own, from the `routes.ts` of its part, whose links lead here. The operation gets the
 * params and the search parameters it declares, decoded and typed. An address it cannot read is a page not found.
 * @param allowUnregistered - Lets a logged-in user who has not accepted the terms see the page.
 * For the pages registration itself takes: /register and the email verification before it.
 * @param servedOn - Optional: `'auth-domain'` for a page served on the domain that signs users in
 * and nowhere else, which the pages of the auth kit set. Without it the page is served on its
 * site, and not on a domain set apart to sign users in.
 * @param operation - Loads everything the page needs. Runs once per request (shared between
 * the page render and generateMetadata via React `cache`). Throwing a service error inside
 * it sends the user to the error view - wrap non-critical calls in {@link withFallback} when
 * a failure should not take the whole page down.
 * @param capabilities - Optional: what the user may do on the page, under keys named for what each
 * allows, such as `update`, built from the loaded data and the session. Each is a capability with the
 * data its authorizer needs, `{ capability, authorizerData }`. They are decided for the session and arrive
 * in `render` as `allowed`, the result of each under the same key. They do not guard the page - a
 * refused one only tells `render` to leave out what the user may not do (an edit button, a form).
 * Access to the page itself is decided in `operation`.
 * @param metadata - Optional Next.js metadata from the loaded data. Titles are plain -
 * the root layout's title template appends the site name.
 * @param render - Renders the page from the loaded data, what is allowed and the session.
 *
 * @example
 * const { page, generateMetadata } = serverPage({
 *     operation: () => omegaquoteServerCapabilities.readPage({
 *         params: { paging: { page: { pageSize, page: 0, cursor: null }, details: undefined } },
 *     }),
 *     capabilities: (_, session) => ({
 *         create: {
 *             capability: omegaquoteCapabilities.create,
 *             authorizerData: session.user ? { userId: session.user.id } : null,
 *         },
 *     }),
 *     metadata: () => ({ title: 'Omegaquotes' }),
 *     render: ({ data, allowed }) => (
 *         <div>
 *             {allowed.create.authorized && <CreateOmegaquoteForm />}
 *             <Quotes quotes={data} />
 *         </div>
 *     ),
 * })
 *
 * export default page
 * export { generateMetadata }
 */
export function serverPage<
    Params extends object,
    Data,
    Authorizers extends CapabilityAuthorizers<Authorizers> = Record<never, never>,
    Search = SearchParams,
>({
    route, allowUnregistered = false, servedOn, operation, capabilities, metadata, render,
}: ServerPageDefinition<Params, Data, Authorizers, Search>): {
    page: (props: PageProps<object>) => Promise<ReactNode>,
    generateMetadata: (props: PageProps<object>) => Promise<Metadata>,
} {
    // The operation must run at most once per request even though both the page and
    // generateMetadata need its result. React `cache` memoizes per request, but only on
    // argument identity - and Next does not guarantee that the page and generateMetadata
    // receive identical params/searchParams promise instances. Serializing the resolved
    // (JSON-safe) values gives a stable key to memoize on.
    const serializeProps = async ({ params, searchParams }: PageProps<object>) =>
        JSON.stringify({ params: await params, searchParams: await searchParams })

    const load = cache(async (serializedProps: string) => {
        const { params, searchParams } = JSON.parse(serializedProps) as {
            params: object,
            searchParams: SearchParams,
        }
        await redirectToServingDomain(servedOn)
        const session = await RenderCacheServerSession.fromNextAuth()
        if (!allowUnregistered) await redirectUnregistered(session)
        const data = await operation({
            params: paramsAt(route, params),
            searchParams: searchAt(route, searchParams),
            session,
        })
        return { data, session, allowed: allowedOfPage(capabilities, data, session) }
    })

    const page = async (props: PageProps<object>): Promise<ReactNode> => {
        try {
            const loaded = await load(await serializeProps(props))
            const pageTitle = metadata ? metadata(loaded.data).title : undefined
            return (
                <>
                    {typeof pageTitle === 'string' && <PageTitleSetter title={pageTitle} />}
                    {await render(loaded)}
                </>
            )
        } catch (error) {
            return <ServiceErrorView error={await handleServiceError(error)} />
        }
    }

    const generateMetadata = async (props: PageProps<object>): Promise<Metadata> => {
        if (!metadata) return {}
        try {
            const loaded = await load(await serializeProps({ ...props, params: props.params.then(encodedAsPageParams) }))
            return metadata(loaded.data)
        } catch (error) {
            await handleServiceError(error)
            return { title: 'Feil' }
        }
    }

    return { page, generateMetadata }
}

/** The params as the operation gets them: read by the route, or as they are without one. */
function paramsAt<Params extends object>(route: LayoutRoute<Params> | undefined, params: object): Params
function paramsAt(route: LayoutRoute<object> | undefined, params: object): object {
    return route ? paramsOf(route, decodedParams(params)) ?? notFound() : params
}

function searchAt<Search>(route: PageRoute<object, Search> | undefined, searchParams: SearchParams): Search
function searchAt(route: PageRoute<object, unknown> | undefined, searchParams: SearchParams): unknown {
    return route ? searchOf(route, searchParams) : searchParams
}

/** Next hands over params percent-encoded, and a route reads them decoded. This is the one time they are decoded. */
function decodedParams(params: object): RawParams {
    return Object.fromEntries(Object.entries(params).map(([name, value]: [string, unknown]) => [
        name,
        Array.isArray(value) ? value.map(part => decodeURIComponent(String(part))) : decodeURIComponent(String(value)),
    ]))
}

/**
 * Next hands a page its params percent-encoded but generateMetadata the same params decoded. They
 * are encoded here as the page gets them, so the operation sees one form and runs once.
 */
function encodedAsPageParams<Params extends object>(params: Params): Params {
    const encoded = (value: unknown) => {
        if (typeof value === 'string') return encodeURIComponent(value)
        if (Array.isArray(value)) return value.map(part => encodeURIComponent(String(part)))
        return value
    }
    return Object.fromEntries(Object.entries(params).map(([name, value]) => [name, encoded(value)])) as Params
}

/**
 * The arguments a serverLayout operation receives - {@link PageOperationArgs} without the
 * searchParams, which Next.js does not give to layouts.
 */
export type LayoutOperationArgs<Params extends object = object> = {
    params: Params,
    session: ServerPageSession,
}

type LayoutProps<Params extends object> = {
    params: Promise<Params>,
    children: ReactNode,
}

/**
 * serverPage for layouts: builds a layout from a data-loading operation and a renderer. The
 * operation calls service operations through server capabilities, as a page's does, and a service
 * error thrown from it is handled as in a page - NOT FOUND renders the not-found page,
 * UNAUTHENTICATED sends the user to login, and every other service error renders
 * `ServiceErrorView` in place of the layout and the pages under it.
 *
 * A layout needs this even when every page under it is built with serverPage: an error thrown
 * by a layout is not caught by the pages it wraps, so an expected service error would otherwise
 * land in the error boundary as if it were a bug.
 *
 * Not for the root layout - it renders the document itself, so it has nothing to show an error
 * view in. It reads nothing but the session, and has nothing to show if that read fails.
 *
 * @param route - As for {@link serverPage}: that of the page or the folder the layout stands at.
 * @param allowUnregistered - As for {@link serverPage}: for a layout the registration pages live
 * under, which then leaves the check to its pages.
 * @param operation - Loads everything the layout needs. Throwing a service error inside it
 * shows the error view instead of the layout and its pages.
 * @param capabilities - Optional, as for {@link serverPage}: what the user may do on the layout,
 * decided for the session and given to `render` as `allowed`, under the same keys.
 * @param render - Renders the layout around `children` from the loaded data, what is allowed and
 * the session.
 *
 * @example
 * export default serverLayout({
 *     route: articleRoutes.category,
 *     operation: ({ params }) => articleCategoryServerCapabilities.read({ params: { name: params.category } }),
 *     render: ({ data: category, children }) => <SideBar category={category}>{children}</SideBar>,
 * })
 */
export function serverLayout<
    Params extends object,
    Data,
    Authorizers extends CapabilityAuthorizers<Authorizers> = Record<never, never>,
>({ route, allowUnregistered = false, operation, capabilities, render }: {
    route?: LayoutRoute<Params>,
    allowUnregistered?: boolean,
    operation: (args: LayoutOperationArgs<Params>) => Awaitable<Data>,
    capabilities?: CapabilitiesOf<Data, Authorizers>,
    render: (args: {
        data: Data,
        allowed: AllowedOf<Authorizers>,
        children: ReactNode,
        session: ServerPageSession,
    }) => Awaitable<ReactNode>,
}): (props: LayoutProps<object>) => Promise<ReactNode> {
    return async ({ params, children }) => {
        try {
            const loaded = await withPageSession(async session => {
                if (!allowUnregistered) await redirectUnregistered(session)
                const data = await operation({ params: paramsAt(route, await params), session })
                return { data, session, allowed: allowedOfPage(capabilities, data, session) }
            })
            return await render({ ...loaded, children })
        } catch (error) {
            return <ServiceErrorView error={await handleServiceError(error)} />
        }
    }
}

/**
 * Marks a service operation call inside a serverPage operation as non-critical: if it fails
 * with a service error the given fallback value is returned instead of the failure taking
 * the whole page to the error view. Next.js control-flow errors and non-service errors
 * still propagate.
 *
 * @param operationPromise - The call that is allowed to fail.
 * @param fallbackValue - What to return in place of its result when it does.
 * @param fallbackOn - Limits the fallback to service errors with one of these codes. Any other
 * service error propagates as if the call was not wrapped. Leave it out to fall back on every
 * service error.
 *
 * @example
 * operation: async ({ params }) => ({
 *     user: await userServerCapabilities.read({ params }),
 *     flairs: await withFallback(flairServerCapabilities.readUserFlairs({ params }), []),
 *     // Only a missing locker gets the fallback - a visitor without access still gets the error.
 *     locker: await withFallback(lockerServerCapabilities.read({ params }), null, ['NOT FOUND']),
 * })
 */
export async function withFallback<Data, Fallback>(
    operationPromise: Promise<Data>,
    fallbackValue: Fallback,
    fallbackOn?: ErrorCode[]
): Promise<Data | Fallback> {
    try {
        return await operationPromise
    } catch (error) {
        const serviceError = serviceErrorOf(error)
        if (fallbackOn && !fallbackOn.some(errorCode => errorCode === serviceError.errorCode)) throw error
        return fallbackValue
    }
}

/**
 * Loads the session of the render and hands it to the callback. {@link serverLayout} and
 * `Suspendful` load through it. Beside them it is for a server component that still reads for itself
 * and needs the session too, and for one that needs the session alone, such as `RevueShell`. One
 * that only reads calls a server capability with nothing around it.
 * docs/developers/frontend/calling-services.md names them all, and nothing new is added to them: a
 * read belongs in the `operation` of a page, a layout or a `Suspendful`. Errors are not handled here;
 * wrap calls in {@link withFallback}, catch them with {@link handleServiceError}, or let them hit the
 * error boundary.
 */
export async function withPageSession<Result>(
    callback: (session: ServerPageSession) => Awaitable<Result>
): Promise<Result> {
    return callback(await RenderCacheServerSession.fromNextAuth())
}
