import { routeNamed } from './routes'
import type { Mount, PageName, ParamsNamed, SearchNamed } from './routes'
import type { PageOperationArgs, ServerPageDefinition } from '@/app/ServerPage'
import type { CapabilityAuthorizers } from '@/auth/authorizer/capabilities'
import type { Awaitable } from '@/lib/awaitable'

/**
 * Pages that several sites show. A kit is made from the routes of its pages, which stand at the `Mount` they are given,
 * as those of every part of a site. Its `routes` gives them for one mount, and its `page` declares one page, in a file
 * of its own. A kit whose pages differ between the mounts takes a config beside the mount.
 *
 * Client components link through a kit, so this file and every kit.ts import nothing of the server but types. A page is
 * the definition that serverPage takes, and the page file of a mount calls serverPage. A page file imports its own page
 * and never a list of them: Next sends a visitor the client components of every page the file reaches, also of one that
 * is imported lazily.
 *
 * @example
 * // jobAds/kit.ts
 * export const jobAdPageKit = PageKit(({ mount }) => routes(mount, {
 *     list: page('/'),
 *     jobAd: dynamicPage('[nameAndId]', by<JobAd>().nameAndId({ name: 'articleName', id: 'id' })),
 * }))
 * // jobAds/pages/JobAdPage.tsx
 * export const jobAdPage = jobAdPageKit.page({
 *     route: 'jobAd',
 *     operation: ({ params }) => jobAdServerCapabilities.read({ params: { id: params.nameAndId.id } }),
 *     render: ({ data, mount, routes }) => <JobAd jobAd={data} mount={mount} back={routes.list.href} />,
 * })
 * // config.ts of a mount
 * export const omegaJobAdPages: PageKitConfig = { mount: { site: 'OMEGAWEB', mount: '/job-ads' } }
 * // routes.ts of a mount
 * export const omegaJobAdRoutes = jobAdPageKit.routes(omegaJobAdPages)
 * // the page file of a mount
 * const { page, generateMetadata } = serverPage(jobAdPage(omegaJobAdPages))
 * @example
 * // A kit with a config, which its pages are given as `config`
 * export const eventPageKit = PageKit(({ mount, config }: PageKitConfig<EventPagesConfig>) => routes(mount, { … }))
 */
export function PageKit<Given extends PageKitConfig, Routes extends object>(
    routesOf: (given: Given) => Routes,
): PageKit<Given, Routes> {
    return {
        routes: routesOf,
        page: ({ route, operation, metadata, render, ...options }) => given => {
            const mounted = { ...given, routes: routesOf(given) }
            return {
                ...options,
                route: routeNamed(mounted.routes, route),
                operation: args => operation({ ...args, ...mounted }),
                metadata: metadata && (data => metadata(data, mounted)),
                render: args => render({ ...args, ...mounted }),
            }
        },
    }
}

/** What a mount gives a kit: where its pages stand, and the config of the kit if it has one. */
export type PageKitConfig<Config = never> = { mount: Mount } & ([Config] extends [never] ? object : { config: Config })

type PageKit<Given, Routes extends object> = {
    readonly routes: (given: Given) => Routes,
    readonly page: <
        const Name extends PageName<Routes>,
        Data,
        Authorizers extends CapabilityAuthorizers<Authorizers> = Record<never, never>,
    >(
        definition: KitPageDefinition<Given & { routes: Routes }, Routes, Name, Data, Authorizers>,
    ) => (given: Given) => ServerPageDefinition<ParamsNamed<Routes, Name>, Data, Authorizers, SearchNamed<Routes, Name>>,
}

/**
 * What serverPage takes, with the mount, the config and the routes there given to each function that may need them. The
 * routes hold functions, so a page gives a client component the mount and not the routes.
 */
type KitPageDefinition<Mounted, Routes, Name, Data, Authorizers> = Pick<
    ServedPage<Data, Authorizers>, 'allowUnregistered' | 'servedOn' | 'capabilities'
> & {
    /** The page's own, by the name its links have in the kit's routes, such as `event.attendance`. */
    route: Name,
    operation: (
        args: PageOperationArgs<ParamsNamed<Routes, Name>, SearchNamed<Routes, Name>> & Mounted,
    ) => Awaitable<Data>,
    metadata?: (data: Data, mounted: Mounted) => ReturnType<NonNullable<ServedPage<Data, Authorizers>['metadata']>>,
    render: (
        args: Parameters<ServedPage<Data, Authorizers>['render']>[0] & Mounted,
    ) => ReturnType<ServedPage<Data, Authorizers>['render']>,
}
type ServedPage<Data, Authorizers> = ServerPageDefinition<object, Data, Authorizers, unknown>
