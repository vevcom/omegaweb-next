import { flairOperations } from '@/services/flairs/operations'
import { standardStoreFiles } from '@/lib/standardStore/files'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'
import type { StandardStoreFile } from '@/lib/standardStore/files'
import type { Data } from '@/services/serviceOperation'

type SeedFlairConfig = Pick<Data<typeof flairOperations.create>, 'name' | 'color'> & {
    standardStoreFile: StandardStoreFile,
}

export const seedFlairsConfig = [
    {
        name: 'Påskekappe',
        color: { red: 255, green: 255, blue: 153 },
        standardStoreFile: standardStoreFiles.kappemannPaske,
    },
    {
        name: 'Diamantkappe',
        color: { red: 0, green: 204, blue: 255 },
        standardStoreFile: standardStoreFiles.kappemannDiamant,
    },
    {
        name: 'Gullkappe',
        color: { red: 255, green: 215, blue: 0 },
        standardStoreFile: standardStoreFiles.kappemannGull,
    },
    {
        name: 'Solvkappe',
        color: { red: 217, green: 217, blue: 217 },
        standardStoreFile: standardStoreFiles.kappemannSolv,
    },
    {
        name: 'Bronsekappe',
        color: { red: 255, green: 153, blue: 0 },
        standardStoreFile: standardStoreFiles.kappemannBronse,
    },
] as const satisfies SeedFlairConfig[]

/**
 * Upserts all flairs in the intended rank order given by the config.
 */
export const seedFlairs = defineSeedOperation(async (prisma: PrismaClient) => {
    for (const flair of seedFlairsConfig) {
        await upsertFlair(prisma, flair)
    }
})

async function upsertFlair(prisma: PrismaClient, flair: SeedFlairConfig) {
    return upsert({
        checkExistence: () => prisma8Of(prisma).orm.public.Flair.where({ name: flair.name }).select('id').first(),
        create: () => createFlair(flair),
        update: () => {},
    })
}

async function createFlair(flair: SeedFlairConfig) {
    const uploadData = await flair.standardStoreFile.imageUploadData({ name: flair.name, alt: flair.name })
    return flairOperations.create.internalCall({
        data: {
            name: flair.name,
            color: flair.color,
            ...uploadData,
        }
    })
}
