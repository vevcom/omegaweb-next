import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

/** The page of a key is named by the key, which may hold any character. */
export function apiKeyHref(apiKeysHref: AppHref, name: string): AppHref {
    return appHref(`${apiKeysHref}/${encodeURIComponent(name)}`)
}
