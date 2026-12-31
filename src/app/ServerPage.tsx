import '@ow-server-only'
import ServiceErrorView from '@/components/ServiceErrorView/ServiceErrorView'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import { Smorekopp } from '@/services/error'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import { signInHref } from '@/pageKits/auth/flowHrefs'
import { authPageKit } from '@/pageKits/auth/kit'
import { authPagesOf } from '@/pageKits/auth/authPagesOf'
import { metadataOfPage } from '@/app/sharingMetadata'
import { domainContextOfRequest, redirectToServingDomain, siteRedirect } from '@/app/domainContextOfRequest'
import { paramsOf, searchOf } from '@/lib/routes/routes'
import { notFound, unstable_rethrow as unstableRethrow } from 'next/navigation'
import { cache } from 'react'
import type { ErrorCode } from '@/services/error'
import type { AllowedCapabilities, CapabilityAuthorizers } from '@/auth/authorizer/capabilities'
import type { AnySession } from '@/auth/session/Session'
import type { Metadata } from 'next'
import type { PageMetadata } from '@/app/sharingMetadata'
import type { ReactNode } from 'react'
import type { Awaitable } from '@/lib/awaitable'
import type { ServedOn } from '@/lib/sites/context'
import type { LayoutRoute, PageRoute, RawParams } from '@/lib/routes/routes'

export type SearchParams = Record<string, string | string[] | undefined>

export type ServerPageSession = AnySession

/**
 * What the operation of a page is given. A page without a `route` declares its params with it:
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

export type CapabilitiesOf<Data, Authorizers> = (data: Data, session: ServerPageSession) => Authorizers

type SharedDefinition<Data, Authorizers> = {
    /** Lets in a user who has not accepted the terms, who is otherwise sent to accept them. */
    allowUnregistered?: boolean,
    /** What the user may do here, which `render` gets as `allowed`. It refuses no one: `operation` does. */
    capabilities?: CapabilitiesOf<Data, Authorizers>,
}

export type ServerPageDefinition<Params extends object, Data, Authorizers, Search> = SharedDefinition<Data, Authorizers> & {
    /** The page's own, from the `routes.ts` of its part. An address it cannot read is a page not found. */
    route?: PageRoute<Params, Search>,
    /** `'auth-domain'` for a page that is served where users sign in and not on its site. */
    servedOn?: ServedOn,
    /** Loads all the page needs, once per request, and decides who may see it. Its service errors are shown instead. */
    operation: (args: PageOperationArgs<Params, Search>) => Awaitable<Data>,
    /** The title without the name of the site, and what a link to the page is shared with. */
    metadata?: (data: Data) => PageMetadata,
    render: (loaded: Loaded<Data, Authorizers>) => Awaitable<ReactNode>,
}

type Loaded<Data, Authorizers> = {
    data: Data,
    allowed: AllowedOf<Authorizers>,
    session: ServerPageSession,
}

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

/** Gives back the service error to show. One that something is not found, or takes a login, leaves the page instead. */
export async function handleServiceError(error: unknown): Promise<Smorekopp> {
    const serviceError = serviceErrorOf(error)
    if (serviceError.errorCode === 'NOT FOUND') notFound()
    if (serviceError.errorCode === 'UNAUTHENTICATED') await siteRedirect(await authPathWithCallback('login'))
    return serviceError
}

/** Gives a service error back and throws on what is none: a bug, or the redirect or notFound of Next. */
export function serviceErrorOf(error: unknown): Smorekopp {
    unstableRethrow(error)
    if (!isServiceError(error)) throw error
    return error
}

// `instanceof` narrows to `Smorekopp<any>`, which eslint's no-unsafe-return refuses to return.
function isServiceError(error: unknown): error is Smorekopp {
    return error instanceof Smorekopp
}

async function redirectUnregistered({ user }: ServerPageSession) {
    const hasNotFinishedRegistering = user && !user.acceptedTerms
    if (hasNotFinishedRegistering) {
        await siteRedirect(await authPathWithCallback('register'), { servedOn: 'auth-domain' })
    }
}

async function authPathWithCallback(page: 'login' | 'register') {
    const context = await domainContextOfRequest()
    const pagesOfSite = authPagesOf(context.site())
    const backToThisPage = { callbackUrl: context.path }
    return page === 'login'
        ? signInHref(pagesOfSite, backToThisPage)
        : authPageKit.routes(pagesOfSite).register.query(backToThisPage)
}

/** How a page is built with it is in docs/developers/frontend/calling-services.md. */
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
    const loadOncePerRequest = cache(async (address: string) => {
        const { params, searchParams } = JSON.parse(address) as {
            params: RawParams,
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
            const loaded = await loadOncePerRequest(await addressOf({ ...props, params: decodedParams(props.params) }))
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
            const loaded = await loadOncePerRequest(await addressOf(props))
            return await metadataOfPage(metadata(loaded.data))
        } catch (error) {
            await handleServiceError(error)
            return { title: 'Feil' }
        }
    }

    return { page, generateMetadata }
}

/**
 * What React's `cache` knows the request by. It compares its arguments by identity, and Next may give the page and
 * generateMetadata promises of their own.
 */
async function addressOf({ params, searchParams }: PageProps<object>) {
    return JSON.stringify({ params: await params, searchParams: await searchParams })
}

function paramsAt<Params extends object>(route: LayoutRoute<Params> | undefined, params: RawParams): Params
function paramsAt(route: LayoutRoute<object> | undefined, params: RawParams): object {
    return route ? paramsOf(route, params) ?? notFound() : params
}

function searchAt<Search>(route: PageRoute<object, Search> | undefined, searchParams: SearchParams): Search
function searchAt(route: PageRoute<object, unknown> | undefined, searchParams: SearchParams): unknown {
    return route ? searchOf(route, searchParams) : searchParams
}

/** Next gives a page and a layout their params percent-encoded, and generateMetadata the same ones decoded already. */
async function decodedParams(params: Promise<object>): Promise<RawParams> {
    return Object.fromEntries(Object.entries(await params).map(([name, value]: [string, unknown]) => [
        name,
        Array.isArray(value) ? value.map(part => decodeURIComponent(String(part))) : decodeURIComponent(String(value)),
    ]))
}

/** What the operation of a layout is given. Next gives a layout no search parameters. */
export type LayoutOperationArgs<Params extends object = object> = {
    params: Params,
    session: ServerPageSession,
}

type LayoutProps<Params extends object> = {
    params: Promise<Params>,
    children: ReactNode,
}

type ServerLayoutDefinition<Params extends object, Data, Authorizers> = SharedDefinition<Data, Authorizers> & {
    /** That of the page or the folder the layout stands at. An address it cannot read is a page not found. */
    route?: LayoutRoute<Params>,
    /** Loads all the layout needs. Its service errors are shown in place of the layout and the pages under it. */
    operation: (args: LayoutOperationArgs<Params>) => Awaitable<Data>,
    render: (loaded: Loaded<Data, Authorizers> & { children: ReactNode }) => Awaitable<ReactNode>,
}

/** {@link serverPage} for a layout, whose errors the pages under it do not catch. */
export function serverLayout<
    Params extends object,
    Data,
    Authorizers extends CapabilityAuthorizers<Authorizers> = Record<never, never>,
>({
    route, allowUnregistered = false, operation, capabilities, render,
}: ServerLayoutDefinition<Params, Data, Authorizers>): (props: LayoutProps<object>) => Promise<ReactNode> {
    return async ({ params, children }) => {
        try {
            const loaded = await withPageSession(async session => {
                if (!allowUnregistered) await redirectUnregistered(session)
                const data = await operation({ params: paramsAt(route, await decodedParams(params)), session })
                return { data, session, allowed: allowedOfPage(capabilities, data, session) }
            })
            return await render({ ...loaded, children })
        } catch (error) {
            return <ServiceErrorView error={await handleServiceError(error)} />
        }
    }
}

/** For a read that may fail without taking the page down, on every service error or on those with a code in `fallbackOn`. */
export async function withFallback<Data, Fallback>(
    operationPromise: Promise<Data>,
    fallbackValue: Fallback,
    fallbackOn?: ErrorCode[]
): Promise<Data | Fallback> {
    try {
        return await operationPromise
    } catch (error) {
        const { errorCode } = serviceErrorOf(error)
        const mayFallBack = !fallbackOn || fallbackOn.includes(errorCode)
        if (!mayFallBack) throw error
        return fallbackValue
    }
}

/** For the few server components that read for themselves, which docs/developers/frontend/calling-services.md names. */
export async function withPageSession<Result>(
    callback: (session: ServerPageSession) => Awaitable<Result>
): Promise<Result> {
    return callback(await RenderCacheServerSession.fromNextAuth())
}
