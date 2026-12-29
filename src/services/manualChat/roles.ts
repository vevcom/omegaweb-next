import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { ReadUserIdsOfChatSpace } from '@/services/chat/spaces/admins'

export const readManualChatSpaceAdminUserIds: ReadUserIdsOfChatSpace = async ({ prisma, spaceId }) => {
    const admins = await prisma8Of(prisma).orm.public.ManualChatSpaceAdmin.where({ spaceId }).select('userId').all()
    return admins.map(admin => admin.userId)
}
