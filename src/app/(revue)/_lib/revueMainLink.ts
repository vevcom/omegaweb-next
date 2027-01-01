import { revueYearRoutes } from '@/app/(revue)/revue/[year]/routes'

/** Where a link to a revue goes, for everyone: its teaser until the release, and its own page from then. */
export function revueMainLink(revue: { year: number, released: boolean }) {
    const revuePage = revueYearRoutes.revue(revue)
    return revue.released ? revuePage : revuePage.teaser
}
