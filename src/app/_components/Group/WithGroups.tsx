import { Suspendful } from '@/app/Suspendful'
import GroupsProvider from '@/contexts/Groups'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import type { ReactNode } from 'react'

/**
 * A part of a page that names or picks groups, behind a boundary of its own while the groups the
 * session may see are read, so the page is not held back by them. With `when` false the part is
 * one that shows no groups to this visitor, and it is rendered as it is with nothing read.
 */
export default function WithGroups({ when = true, fallback, children }: {
    when?: boolean,
    fallback: ReactNode,
    children: ReactNode,
}) {
    if (!when) return children
    return (
        <Suspendful
            operation={({ session }) => groupServerCapabilities.readExpandedOfAllTypes({
                params: { groupTypes: groupTypesReadBy(session) },
            })}
            fallback={fallback}
            render={({ data }) => <GroupsProvider groups={data}>{children}</GroupsProvider>}
        />
    )
}
