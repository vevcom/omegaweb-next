import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'

/** Includes what a visibility requires, in the order it was saved in, as `visibilityIncluder` does for Prisma 7. */
export const withRequirements = prisma8Of(root).orm.public.Visibility.fragment(visibilities => visibilities
    .include('requirements', requirements => requirements
        .orderBy(({ id }) => id.asc())
        .include('conditions', conditions => conditions.orderBy(({ id }) => id.asc()))))
