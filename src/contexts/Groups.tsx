'use client'
import { createContext, useContext } from 'react'
import type { ExpandedGroupsOfAllTypes } from '@/services/groups/types'
import type { ReactNode } from 'react'

const GroupsContext = createContext<ExpandedGroupsOfAllTypes | null>(null)

const noGroups: ExpandedGroupsOfAllTypes = {
    CLASS: null,
    COMMITTEE: null,
    INTEREST_GROUP: null,
    MANUAL_GROUP: null,
    OMEGA_MEMBERSHIP_GROUP: null,
    STUDY_PROGRAMME: null,
    REVUE_SUB_GROUP: null,
}

/**
 * The groups the server read for the part of a page it is placed around, or null where the page
 * read none, since the part shows no groups to this visitor. A pop-up opened inside it has them too.
 */
export default function GroupsProvider({ groups, children }: {
    groups: ExpandedGroupsOfAllTypes | null,
    children: ReactNode,
}) {
    return <GroupsContext.Provider value={groups}>{children}</GroupsContext.Provider>
}

/**
 * The groups handed down as a prop by a server parent one step up, or else those of the GroupsProvider.
 * It is given none of any type where the page read none. The session in the browser can still show a reader
 * there when it is not the one the page was rendered for: an older one, or a newer one, as of a user who
 * signed in in another tab, until the page is loaded again.
 */
export function useGroups(handedDown?: ExpandedGroupsOfAllTypes): ExpandedGroupsOfAllTypes {
    const provided = useContext(GroupsContext)
    return handedDown ?? provided ?? noGroups
}
