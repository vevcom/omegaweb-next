import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma } from '@/prisma-pn-client-instance'

/** Removes the login sessions that have run out, the ended ones among them. Run by a worker (src/workers/definitions.ts). */
export async function removeExpiredLoginSessions() {
    await prisma8Of(prisma).orm.public.LoginSession
        .where(({ expiresAt }) => expiresAt.lt(new Date()))
        .deleteAndCount()
}
