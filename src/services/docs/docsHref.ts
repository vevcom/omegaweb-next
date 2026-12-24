import { appHref } from '@/lib/sites/href'
import type { DocsPath } from './types'
import type { AppHref } from '@/lib/sites/href'

export function docsHref(path: DocsPath): AppHref {
    return appHref(`/docs/${path.join('/')}`)
}
