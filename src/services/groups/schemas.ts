import { groupParamsFieldSchemas } from './subservice/schemas'
import { z } from 'zod'
import type { MembershipSelectorType } from './types'

const membershipSelectorSchema: z.ZodType<MembershipSelectorType> = z.union([
    z.number(),
    z.literal('ACTIVE'),
    z.literal('ALL'),
])

const user = groupParamsFieldSchemas.pick({
    userId: true,
})

/** The schemas of the cross-type operations, which are not on a contract. */
export const groupSchemas = {
    params: {
        readExpandedOfAllTypes: groupParamsFieldSchemas.pick({ groupTypes: true }),
        /**
         * The order here selects memberships rather than naming one order: a number, 'ACTIVE' or
         * 'ALL' - see `MembershipSelectorType`.
         */
        readMembershipsOfUserOfAllTypes: user.extend({
            order: membershipSelectorSchema.optional(),
        }),
        readUsersOfGroups: groupParamsFieldSchemas.pick({
            groups: true,
        }),
        readGroupsOfUser: user,
        destroy: groupParamsFieldSchemas.pick({ groupId: true }),
    },
}
