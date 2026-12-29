import '@ow-server-only'
import { withAvailableMethods } from './withAvailableMethods'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'

/** Includes the methods a channel offers, and how many channels are under it. */
export const withMethodsAndChildren = prisma8Of(root).orm.public.NotificationChannel.fragment(channels => channels
    .with(withAvailableMethods)
    .include('children', children => children.count()))
