import { prisma } from '@/prisma-pn-client-instance'
import { defaultRevuePalette } from '@/app/(revue)/_lib/revueTheme'
import { revueOperations } from '@/services/revue/operations'
import { expect, test } from '@jest/globals'
import { readFileSync } from 'node:fs'

// The suite's database is pushed from the schema, so it has the columns, and only the data step is run.
const migration = readFileSync('src/prisma/migrations/20270101120000_revue_release/migration.sql', 'utf8')
const dataStep = migration.slice(migration.indexOf('UPDATE "Revue"'), migration.indexOf('-- CreateIndex'))

test('every revue but that of the highest year is released, and each has a teaser of its own', async () => {
    for (const year of [2025, 2026, 2024]) {
        await revueOperations.create.internalCall({ data: { year, name: `Revyen ${year}`, ...defaultRevuePalette } })
    }
    await prisma.revue.updateMany({ data: { releaseTime: null, teaserArticleId: null } })

    for (const statement of dataStep.split(';').filter(part => part.trim())) await prisma.$executeRawUnsafe(statement)

    const revues = await prisma.revue.findMany({
        orderBy: { year: 'desc' },
        include: { teaserArticle: { include: { coverImage: true, articleSections: true } } },
    })
    expect(revues.map(({ year, releaseTime, createdAt }) => [year, releaseTime?.getTime() === createdAt.getTime()]))
        .toEqual([[2026, false], [2025, true], [2024, true]])
    expect(revues[0].releaseTime).toBeNull()
    for (const { id, teaserArticle } of revues) {
        expect(teaserArticle).toMatchObject({
            name: 'Teaser',
            articleSections: [],
            coverImage: { name: `revue_teaser_cover_${id}`, imageId: null },
        })
    }
})
