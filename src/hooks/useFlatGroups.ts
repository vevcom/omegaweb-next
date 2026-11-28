'use client'
import { useGroups } from '@/contexts/Groups'
import { flattenExpandedGroups } from '@/services/groups/flattenExpandedGroups'
import type { ExpandedGroup } from '@/services/groups/types'

/** Every group as one list, for naming the groups of a visibility. */
export default function useFlatGroups(): ExpandedGroup[] {
    return flattenExpandedGroups(useGroups())
}
