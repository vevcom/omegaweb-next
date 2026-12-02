import { GroupType } from '@/prisma-generated-pn-types'
import { z } from 'zod'
import type { MembershipSelectorType } from './types'

const membershipSelectorSchema: z.ZodType<MembershipSelectorType> = z.union([
    z.number(),
    z.literal('ACTIVE'),
    z.literal('ALL'),
])

export const groupDataFieldSchemas = z.object({
    userIds: z.array(z.number()),
    userId: z.number(),
    admin: z.boolean(),
    title: z.string().min(1, 'Tittelen kan ikke være tom'),
    pensioned: z.boolean(),
    /**
     * The users that are to be kept on into the new order, and whether each one administers the
     * group there. Every one of them must be an active member of the group's current order.
     */
    keep: z.array(z.object({
        userId: z.number(),
        admin: z.boolean(),
    })),
})

/**
 * Every common operation addresses a group by its `groupId` - the group type's own service is
 * responsible for mapping its own identifiers (a committee's shortName, say) onto a groupId before
 * calling through.
 */
export const groupParamsFieldSchemas = z.object({
    groupId: z.number(),
    /**
     * The order to manage the memberships of. Left out it is the group's own current order, which is
     * the one being managed in all but the historical cases.
     */
    order: z.number().optional(),
    userId: z.number(),
    /**
     * Leave out to read memberships of every order, active and inactive alike.
     */
    active: z.boolean().optional(),
    groups: z.array(z.object({
        groupId: z.number(),
        admin: z.boolean(),
    })),
    groupTypes: z.array(z.nativeEnum(GroupType)),
})

const user = groupParamsFieldSchemas.pick({
    userId: true,
})

/** The schemas of the cross-type operations, which are not on a contract. */
export const groupSchemas = {
    params: {
        readExpandedOfAllTypes: groupParamsFieldSchemas.pick({ groupTypes: true }),
        readMembershipsOfUserOfType: user,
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
