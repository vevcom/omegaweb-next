'use client'
import useDomainContext from './useDomainContext'
import { DomainContext } from '@/lib/sites/context'
import { hrefOfLink } from '@/lib/routes/link'
import { useRouter } from 'next/navigation'
import { useMemo } from 'react'
import type { ResolveHrefOptions } from '@/lib/sites/context'
import type { AppHref } from '@/lib/sites/href'
import type { SiteName } from '@/lib/sites/site'
import type { Link } from '@/lib/routes/link'

type NextRouter = ReturnType<typeof useRouter>
type NavigateOptions = Parameters<NextRouter['push']>[1] & ResolveHrefOptions

/** Next's router, taking links and app paths where it takes hrefs. */
export type SiteRouter<OnSite extends SiteName = SiteName> = Omit<NextRouter, 'push' | 'replace' | 'prefetch'> & {
    push: (to: Link<OnSite> | AppHref, options?: NavigateOptions) => void,
    replace: (to: Link<OnSite> | AppHref, options?: NavigateOptions) => void,
    prefetch: (to: Link<OnSite> | AppHref, options?: Parameters<NextRouter['prefetch']>[1]) => void,
}

/**
 * The router for links and app paths: push, replace and prefetch take one and go where it is for the domain
 * the visitor is on, the way SiteLink renders a link. The rest of the router is as it is. The
 * router keeps its identity between renders on the same page, as Next's does, for effects that
 * depend on it.
 */
export default function useSiteRouter<OnSite extends SiteName = SiteName>(): SiteRouter<OnSite> {
    const router = useRouter()
    const { domain, path } = useDomainContext()
    return useMemo(() => {
        const context = DomainContext.fromAppPath(domain, path)
        const resolve = (to: Link | AppHref, options?: NavigateOptions) =>
            context.resolveHref(hrefOfLink(to), {
                toMainDomainServingSite: options?.toMainDomainServingSite,
                servedOn: options?.servedOn,
            })
        return {
            ...router,
            push: (to, options?: NavigateOptions) => router.push(resolve(to, options), options),
            replace: (to, options?: NavigateOptions) => router.replace(resolve(to, options), options),
            prefetch: (to, options) => router.prefetch(resolve(to), options),
        }
    }, [router, domain, path])
}
