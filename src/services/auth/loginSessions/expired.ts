import '@ow-server-only'
import { prisma } from '@/prisma-pn-client-instance'

/** Removes the login sessions that have run out, the ended ones among them. Run by a worker (src/workers/definitions.ts). */
export async function removeExpiredLoginSessions() {
    await prisma.loginSession.deleteMany({ where: { expiresAt: { lt: new Date() } } })
}
