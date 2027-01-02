import '@ow-server-only'
import { everyUserWhere } from '@/auth/visibility/everyUserWhere'
import { passesVisibilityWhere } from '@/auth/visibility/passesVisibilityWhere'
import { accessOfEvent } from '@/services/events/access'
import { creatorHoldsDraft } from '@/services/events/auth'
import { holdsPermissionWhere } from '@/services/permissions/holdsPermissionWhere'
import type { ChannelAccessArgs } from '@/services/notifications/channels/types'
import type { EventAccess } from '@/services/events/types'
import type { Permission, Prisma } from '@/prisma-generated-pn-types'

/**
 * The users with access to the channels of an event: those who may see it, and those registered for
 * it, since an administrator may register one who does not see it.
 */
export async function usersOfEventChannelWhere(
    { prisma, channel, defaultPermissions }: ChannelAccessArgs,
): Promise<Prisma.UserWhereInput> {
    const event = await prisma.event.findFirst({
        where: {
            OR: [
                { notificationChannelId: channel.id },
                { infoNotificationChannelId: channel.id },
                { generalNotificationChannelId: channel.id },
            ],
        },
        select: { id: true },
    })
    if (!event) return { id: { in: [] } }
    return {
        OR: [
            whoCanSeeEventWhere(await accessOfEvent(prisma, event.id), defaultPermissions),
            registeredForEventWhere(event.id),
        ],
    }
}

/** The users who pass `canSeeEvent`, as a filter. */
export function whoCanSeeEventWhere(event: EventAccess, defaultPermissions: Permission[]): Prisma.UserWhereInput {
    if (event.published && event.canBeViewedBy === 'ALL') return everyUserWhere
    return {
        OR: [
            holdsPermissionWhere('EVENT_ADMIN', defaultPermissions),
            passesVisibilityWhere(event.adminVisibility),
            ...(event.creatorId !== null && creatorHoldsDraft(event) ? [{ id: event.creatorId }] : []),
            ...(event.published ? event.quotaVisibilities.map(passesVisibilityWhere) : []),
        ],
    }
}

/** The users registered for the event, on a place or waiting for one. */
export function registeredForEventWhere(eventId: number): Prisma.UserWhereInput {
    return {
        EventRegistration: {
            some: {
                OR: [{ quota: { variant: { eventId } } }, { waitingListVariant: { eventId } }],
            },
        },
    }
}
