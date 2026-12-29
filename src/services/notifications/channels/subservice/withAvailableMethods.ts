import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { notificationMethodsArray } from '@/services/notifications/constants'

/** Includes the methods a channel offers. */
export const withAvailableMethods = prisma8Of(root).orm.public.NotificationChannel
    .fragment(channels => channels.include('availableMethods', methods => methods.select(...notificationMethodsArray)))
