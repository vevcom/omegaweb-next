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
 * read none, since the part shows no groups to this visitor. A pop-up's content is rendered by the
 * nearest PopUpProvider, so a part whose own pop-ups show groups has a PopUpProvider placed inside
 * this one.
 */
export default function GroupsProvider({ groups, children }: {
    groups: ExpandedGroupsOfAllTypes | null,
    children: ReactNode,
}) {
    return <GroupsContext.Provider value={groups}>{children}</GroupsContext.Provider>
}

/**
 * The groups handed down as a prop by a server parent one step up, or else those of the GroupsProvider.
 * Where the page read none, which a session in the browser older than the server's can still render a
 * reader for, it is given none of any type.
 */
export function useGroups(handedDown?: ExpandedGroupsOfAllTypes): ExpandedGroupsOfAllTypes {
    const provided = useContext(GroupsContext)
    return handedDown ?? provided ?? noGroups
}
