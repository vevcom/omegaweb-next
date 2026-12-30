import { ClassLevel } from '@/prisma-generated-pn-types'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

const standardStudyProgrammes = [
    {
        name: 'Kybernetikk og robotikk - master (5-årig)',
        code: 'MTTK',
        yearsLength: 5,
        classLevel: ClassLevel.ONE,
        partOfOmega: true,
    },
    {
        name: 'Elektronisk systemdesign og innovasjon - master (5-årig)',
        code: 'MTELSYS',
        yearsLength: 5,
        classLevel: ClassLevel.ONE,
        partOfOmega: true,
    },
    {
        name: 'Kybernetikk og robotikk - master (2-årig)',
        code: 'MITK',
        yearsLength: 2,
        classLevel: ClassLevel.FOUR,
        partOfOmega: true,
    },
]

/**
 * Upserts the study programmes that are always expected to exist, keyed on the unique code. The
 * programme itself is left untouched once it exists - it is edited through the admin pages.
 *
 * Study programmes follow omega's order, so they are always seeded into - and brought up to - the
 * current order. One left behind in an earlier order would block omega from incrementing.
 */
export const seedStudyProgrammes = defineSeedOperation(async (prisma: PrismaClient) => {
    const { StudyProgramme, Group, OmegaOrder } = prisma8Of(prisma).orm.public
    const { order } = await OmegaOrder.orderBy(omegaOrder => omegaOrder.order.desc()).firstOrThrow()

    await Promise.all(standardStudyProgrammes.map(async studyProgramme => {
        const existing = await Group
            .where(({ studyProgramme: programme }) => programme.some({ code: studyProgramme.code }))
            .updateAndCount({ order })
        if (existing) return

        await StudyProgramme.create({
            ...studyProgramme,
            group: group => group.create({ groupType: 'STUDY_PROGRAMME', order }),
        })
    }))
})
