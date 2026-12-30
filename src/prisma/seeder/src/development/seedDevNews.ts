import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

const OLD_NEWS_COUNT = 60
const ACTIVE_NEWS_COUNT = 10

export const seedDevNews = defineSeedOperation(async (prisma: PrismaClient) => {
    const { OmegaOrder, Image } = prisma8Of(prisma).orm.public
    const order = await OmegaOrder.select('order').first()
    if (!order) throw new Error('No omega order found to seed news to')

    const image = await Image.where({ standardImage: 'REALFAGSBYGGET' }).select('id').firstOrThrow()

    const oldEndDateTime = new Date()
    oldEndDateTime.setDate(oldEndDateTime.getDate() - 365)

    const activeEndDateTime = new Date()
    activeEndDateTime.setDate(activeEndDateTime.getDate() + 7)

    // Dev seed data is keyed as dev_<service>_<index> (here: dev_news_old_<index> /
    // dev_news_active_<index>) so re-seeding can find-or-create it by name instead of relying on
    // magic ids.
    await Promise.all([
        ...Array.from({ length: OLD_NEWS_COUNT }).map((_, index) => upsertTestNews(prisma, {
            name: `dev_news_old_${index}`,
            description: 'Omegaweb Next lanserer neste uke',
            endDateTime: oldEndDateTime,
            imageId: image.id,
        })),
        ...Array.from({ length: ACTIVE_NEWS_COUNT }).map((_, index) => upsertTestNews(prisma, {
            name: `dev_news_active_${index}`,
            description: 'Omegaweb Next lanserer neste uke',
            endDateTime: activeEndDateTime,
            imageId: image.id,
        })),
    ])
})

async function upsertTestNews(
    prisma: PrismaClient,
    { name, description, endDateTime, imageId }: {
        name: string,
        description: string,
        endDateTime: Date,
        imageId: number,
    }
) {
    const { NewsArticle } = prisma8Of(prisma).orm.public
    const existingNews = await NewsArticle.where({ articleName: name }).select('id').first()
    if (existingNews) {
        await orNotFound(NewsArticle.whereUnique({ id: existingNews.id }).select('id').updateFirst({ endDateTime }))
        return
    }

    await NewsArticle.create({
        description,
        endDateTime,
        article: article => article.create({ name, coverImage: coverImage => coverImage.create({ imageId }) }),
        visibilityRegular: visibility => visibility.create({}),
        // A requirement with no conditions can never be satisfied, so the admin level admits
        // only those who bypass it with NEWS_ADMIN - seeded news belongs to no group.
        visibilityAdmin: visibility => visibility.create({
            requirements: requirements => requirements.create([{}]),
        }),
    })
}
