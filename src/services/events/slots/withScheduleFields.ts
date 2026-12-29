import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'

/** Reads the fields of `slotScheduleSelection`, for Prisma 8. */
export const withScheduleFields = prisma8Of(root).orm.public.EventSlotSchedule.fragment(schedules => schedules
    .select('start', 'slotMinutes', 'breakMinutes', 'totalMinutes', 'longBreakEveryMinutes', 'longBreakMinutes'))
