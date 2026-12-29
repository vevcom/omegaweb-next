import '@ow-server-only'
import { slotScheduleFields } from './constants'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'

export const withScheduleFields = prisma8Of(root).orm.public.EventSlotSchedule
    .fragment(schedules => schedules.select(...slotScheduleFields))
