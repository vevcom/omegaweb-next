import '@ow-server-only'
import { checkGroupValidity } from '@/lib/groups/checkGroupValidity'
import { inferGroupName } from '@/lib/groups/inferGroupName'
import type { groupsWithRelationsIncluder } from './constants'
import type { Prisma } from '@/prisma-generated-pn-types'

/** An invalid group is named by its id and logged, so that it does not take the pages of the other groups down. */
export function nameOfGroup(group: Prisma.GroupGetPayload<{ include: typeof groupsWithRelationsIncluder }>) {
    const checked = checkGroupValidity(group)
    return checked.valid ? inferGroupName(checked.group) : `Ugyldig gruppe ${group.id}`
}
