import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

/** What the authorizers of a company user's operations need of them: the user and the company they belong to. */
export async function ownershipOf(prisma: PrismaPossibleTransaction<false>, companyUserId: number) {
    const { companyId } = await prisma8Of(prisma).orm.public.CompanyUser
        .whereUnique({ id: companyUserId })
        .select('companyId')
        .firstOrThrow()
    return { companyId, companyUserId }
}
