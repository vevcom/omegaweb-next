import { appHref } from './href'
import { Site } from './site'
import type { AppHref } from './href'
import type { SiteName } from './site'
import type { PageKitConfig } from '@/lib/routes/pageKit'

/**
 * Where a set of pages is mounted in the router: on which site, and at which path under that site's
 * root, which is where a site's own pages are. The site is carried by name, since this is plain data
 * that passes to client components. A page kit is mounted with a `PageKitConfig` instead.
 */
export type PagesMount = {
    site: SiteName,
    /** Where under the site's root the pages are mounted. '' for the root itself. */
    mountPath: '' | `/${string}`,
}

/** The href of a page under the mount: a sub path, with a query string when given. */
export type Href = (subPath?: string, query?: string | null) => AppHref

/**
 * Defines the links of a set of pages as a function of where it is mounted: a `PagesMount`, or what a
 * mount gives a page kit. Pages and components build every link into the set through it, so none of
 * them works out where it is rendered from the url. Either is plain data and passes to client
 * components, where functions cannot, so components take it and call the links function themselves.
 */
export function defineLinks<Config extends PagesMount | PageKitConfig, Links>(
    define: (href: Href, config: Config) => Links,
): (config: Config) => Links {
    return config => {
        const { site, mountPath } = 'mount' in config ? { ...config.mount, mountPath: config.mount.mount } : config
        const base = Site.of(site).pagesPath(mountPath)
        // The root of the site at the root of the app is '', which is no href.
        const href: Href = (subPath = '', query) => {
            const path = `${base}${subPath}` || '/'
            return appHref(`${path}${query ? `?${query}` : ''}`)
        }
        return define(href, config)
    }
}
