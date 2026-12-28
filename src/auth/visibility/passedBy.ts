import '@ow-server-only'
import { and, or } from '@prisma/orm-postgres/orm-client'
import type { MembershipFiltered } from '@/services/groups/types'
import type { DoubleLevel } from '@/services/visibility/types'
import type { Contract } from '@/prisma8-generated/contract.d'
import type { FieldsOf } from '@/prisma/types'
import type { ToOneRelationAccessor } from '@prisma/orm-postgres/orm-client'

/** The visibilities the memberships satisfy, for Prisma 8 as `visibilityFilter` is for Prisma 7. */
export const passedBy = (memberships: MembershipFiltered[]) => (
    visibility: FieldsOf<'Visibility'>
) =>
    visibility.requirements.every(requirement => requirement.conditions.some(condition => or(
        ...memberships.map(membership => and(
            condition.groupId.eq(membership.groupId),
            or(condition.order.isNull(), condition.order.eq(membership.order)),
            ...(membership.active ? [] : [condition.onlyActive.eq(false)]),
            ...(membership.admin ? [] : [condition.onlyAdmins.eq(false)]),
        ))
    )))

type VisibilityRelation = ToOneRelationAccessor<Contract, 'public', 'Visibility'>

/** The rows whose `level` the memberships pass, for Prisma 8 as `doubleLevelVisibilityFilter` is for Prisma 7. */
export const levelPassedBy = (memberships: MembershipFiltered[], level: DoubleLevel) => (
    row: { visibilityRegular: VisibilityRelation, visibilityAdmin: VisibilityRelation }
) => {
    const passes = passedBy(memberships)
    return level === 'ADMIN'
        ? row.visibilityAdmin.some(passes)
        : or(row.visibilityRegular.some(passes), row.visibilityAdmin.some(passes))
}
