import { groupTypesConfig } from '@/services/groups/constants'
import type { GroupType } from '@/prisma-generated-pn-types'

/** The group's name and type, since groups of two types may have the same name. */
export function groupInWords({ name, groupType }: { name: string, groupType: GroupType }): string {
    return `${name} (${groupTypesConfig[groupType].name.toLowerCase()})`
}
