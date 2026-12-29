'use client'
import { useGroups } from '@/contexts/Groups'
import { groupLib } from '@/services/groups/lib'
import type { ExpandedGroup } from '@/services/groups/types'

/** Every group as one list, for naming the groups of a visibility. */
export default function useFlatGroups(): ExpandedGroup[] {
    return groupLib.flattenExpandedGroups(useGroups())
}
