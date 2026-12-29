import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { ReadUserIdsOfChatSpace } from '@/services/chat/spaces/admins'

const userIdsOfMemberships = (which: { active: true } | { active: true, admin: true }): ReadUserIdsOfChatSpace =>
    async ({ prisma, spaceId }) => {
        const memberships = await prisma8Of(prisma).orm.public.Membership
            .where(which)
            .where(({ group }) => group.some(({ committee }) => committee.some({ chatSpaceId: spaceId })))
            .select('userId')
            .all()
        return memberships.map(membership => membership.userId)
    }

export const readActiveCommitteeMemberUserIds = userIdsOfMemberships({ active: true })
export const readActiveCommitteeAdminUserIds = userIdsOfMemberships({ active: true, admin: true })
