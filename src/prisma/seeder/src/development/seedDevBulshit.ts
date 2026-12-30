import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

const BULSHIT_COUNT = 100

export const seedDevBulshit = defineSeedOperation(async (prisma: PrismaClient) => {
    const { Bulshit, User } = prisma8Of(prisma).orm.public
    const user = await User.select('id').first()
    if (!user) {
        return
    }

    await Promise.all(Array.from({ length: BULSHIT_COUNT }, async (_, index) => {
        const quote = `Bulshit ${index + 1}`
        const existing = await Bulshit.where({ quote }).select('id').first()
        if (existing) return

        await Bulshit.create({ quote, bulshitPosterId: user.id })
    }))
})
