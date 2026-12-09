import { GroupType } from '@/prisma-generated-pn-types'
import { z } from 'zod'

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

/** The schemas of the sub-operations that are not on a sub-contract. */
export const groupTypeSchemas = {
    params: {
        readMembershipsOfUserOfType: user,
    },
}
