import { isAtOrUnderPage } from '@/lib/sites/pageAddress'
import { usePathname } from 'next/navigation'

/**
 * The href among `hrefs` that the current page belongs to. That is the longest one the path is at
 * or under, so on /job-ads/archive it is /job-ads rather than /.
 */
export default function useActiveNavHref(hrefs: string[]): string | undefined {
    const pathname = usePathname()
    return hrefs
        .filter(href => isAtOrUnderPage(pathname, href))
        .sort((one, other) => other.length - one.length)
        .at(0)
}
