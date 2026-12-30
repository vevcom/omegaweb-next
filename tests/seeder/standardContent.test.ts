import seed from '@/prisma/seeder/src/seed'
import { CURRENT_OMEGA_ORDER } from '@/prisma/seeder/src/standardContent/seedOrders'
import { prisma } from '@/prisma-pn-client-instance'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { describe, expect, test } from '@jest/globals'

const seedAgain = () => seed({ devData: false, logging: false })

// The database of a test file is seeded with the standard content already, as production is at every deploy but the first.
describe('the standard content seeded again', () => {
    test('makes nothing that is there', async () => {
        const before = await rowsByTable()
        await seedAgain()

        expect(before.OmegaOrder).toHaveLength(CURRENT_OMEGA_ORDER)
        expect(await rowsByTable()).toEqual(before)
    }, 60_000)

    test('leaves what is edited on the site as it is, and makes what is missing', async () => {
        const description = 'Endret'
        await prisma.shop.updateMany({ data: { description } })
        await prisma.mailAlias.updateMany({ data: { description } })
        await prisma.mailingList.updateMany({ data: { description } })
        await prisma.notificationChannel.updateMany({ where: { purpose: 'MANUAL' }, data: { description } })
        await prisma.company.updateMany({ data: { description, website: null } })
        await prisma.newsArticle.updateMany({ data: { description } })
        await prisma.studyProgramme.updateMany({ data: { name: 'Endret' } })
        await prisma.flair.updateMany({ data: { colorR: 1 } })
        await prisma.cabinProductPrice.updateMany({ data: { price: 1 } })
        await prisma.article.updateMany({ where: { special: { not: null } }, data: { name: 'Endret' } })
        await prisma.cmsParagraph.updateMany({ data: { contentMd: 'Endret' } })
        await prisma.cmsLink.updateMany({ data: { text: 'Endret' } })
        await prisma.cmsImage.updateMany({ data: { imageId: null } })
        const { mailAliases: [removed] } = await prisma.mailingList.findUniqueOrThrow({
            where: { name: 'HeutteCom' },
            select: { mailAliases: { take: 1 } },
        })
        await prisma.mailAliasMailingList.delete({ where: { mailAliasId_mailingListId: removed } })
        const edited = await rowsByTable()
        await seedAgain()
        expect(await rowsByTable()).toEqual(edited)

        await prisma.notificationChannel.delete({ where: { name: 'Merch' } })
        await seedAgain()
        const channel = await prisma.notificationChannel.findUniqueOrThrow({
            where: { name: 'Merch' },
            include: { parent: true, mailAlias: true },
        })
        expect(channel.parent.special).toBe('ROOT')
        expect(channel.mailAlias.address).toMatch(/^bleast@/)
    }, 60_000)

    test('brings the groups that follow omega up to its order, and leaves the interest groups', async () => {
        const { order } = await omegaOrderOperations.readCurrent.internalCall({})
        await prisma.group.updateMany({ data: { order: order - 1 } })
        await seedAgain()

        const groups = await prisma.group.findMany({ select: { groupType: true, order: true } })
        const typesIn = (wanted: number) => new Set(
            groups.filter(group => group.order === wanted).map(group => group.groupType)
        )
        expect(typesIn(order)).toEqual(new Set(['CLASS', 'OMEGA_MEMBERSHIP_GROUP', 'STUDY_PROGRAMME']))
        expect(typesIn(order - 1)).toEqual(new Set(['INTEREST_GROUP']))
    }, 60_000)
})

/** Every row of every table, but for when it was last updated, which a seed that brings a row in line moves. */
async function rowsByTable() {
    const tables = await prisma.$queryRaw<{ name: string }[]>`
        SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public'
    `
    const contents = await Promise.all(tables.map(async ({ name }): Promise<[string, string[]]> => {
        const rows = await prisma.$queryRawUnsafe<{ content: string }[]>(
            `SELECT (to_jsonb(it) - 'updatedAt')::text AS content FROM "${name}" it ORDER BY content`
        )
        return [name, rows.map(({ content }) => content)]
    }))
    return Object.fromEntries(contents)
}
