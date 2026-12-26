import { groupParamsFieldSchemas } from './subservice/schemas'
import { GroupType } from '@/prisma-generated-pn-types'
import { z } from 'zod'
import type { MembershipSelectorType } from './types'

const membershipSelectorSchema: z.ZodType<MembershipSelectorType> = z.union([
    z.number(),
    z.literal('ACTIVE'),
    z.literal('ALL'),
])

/** The params of the cross-type operations, which only server code calls. */
export const groupInternalParamsFieldSchemas = groupParamsFieldSchemas.extend({
    /**
     * The order here selects memberships rather than naming one order: a number, 'ACTIVE' or
     * 'ALL' - see `MembershipSelectorType`.
     */
    order: membershipSelectorSchema.optional(),
    groupTypes: z.array(z.nativeEnum(GroupType)),
})
