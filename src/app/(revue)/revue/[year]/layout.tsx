import { getRevue } from './getRevue'
import yearFromParam from './yearFromParam'
import RevueShell from '@/app/(revue)/_components/RevueShell'
import { revueTheme, shownRevueThemeOf } from '@/app/(revue)/_lib/revueTheme'
import { serverLayout, withFallback } from '@/app/ServerPage'
import type { LayoutOperationArgs } from '@/app/ServerPage'

/**
 * A revue's pages, painted with the revue's own theme, or the static one while it is secret. A year that is no revue
 * keeps the static theme, and its page answers with the not-found page beside this layout.
 */
export default serverLayout({
    allowUnregistered: true,
    operation: ({ params }: LayoutOperationArgs<{ year: string }>) => withFallback(
        revueOfParam(params.year), null, ['NOT FOUND']
    ),
    render: ({ data: revue, children }) => (
        <RevueShell theme={revue ? shownRevueThemeOf(revue) : revueTheme}>{children}</RevueShell>
    ),
})

/** Async, so that a segment that is no year falls back as a year with no revue does. */
async function revueOfParam(year: string) {
    return getRevue(yearFromParam(year))
}
