import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

export const seedDevImages = defineSeedOperation(async (prisma: PrismaClient) => {
    const { groupId } = await prisma8Of(prisma).orm.public.OmegaMembershipGroup
        .where({ omegaMembershipLevel: 'SYSKEN' })
        .select('groupId')
        .firstOrThrow()

    await Promise.all(
        Array.from({ length: 10 }).map((_, index) => upsertTestImageCollection(prisma, `dev_images_${index}`, groupId))
    )
})

async function upsertTestImageCollection(
    prisma: PrismaClient,
    name: string,
    memberGroupId: number,
) {
    const { ImageCollection } = prisma8Of(prisma).orm.public
    return upsert({
        checkExistence: () => ImageCollection.where({ name }).select('id').first(),
        create: () => ImageCollection.create({
            name,
            description: 'Bare en test',
            visibilityAdmin: visibility => visibility.create({
                requirements: requirements => requirements.create([{}]),
            }),
            visibilityRegular: visibility => visibility.create({
                requirements: requirements => requirements.create([{
                    conditions: conditions => conditions.create([
                        { groupId: memberGroupId, order: null, onlyActive: true, onlyAdmins: false },
                    ]),
                }]),
            }),
        }),
        update: () => {},
    })
}
