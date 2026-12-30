import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

const OMEGAQUOTE_COUNT = 40

export const seedDevOmegaquotes = defineSeedOperation(async (prisma: PrismaClient) => {
    const { OmegaQuote, User } = prisma8Of(prisma).orm.public
    const user = await User.select('id').firstOrThrow()

    const berries = ['blåbær', 'bringebær', 'bjørnebær', 'kake', 'multer', 'stikkelsbær', 'jordbær']
    const indexing = ['første', 'andre', 'tredje', 'fjerde', 'femte', 'sjette']

    const quotes = Array.from({ length: OMEGAQUOTE_COUNT }).map((_, index) => ({
        author: `Den ${index >= indexing.length ? `${index + 1}'ende` : indexing[index]} veveren på bærtur`,
        quote: `Finnes det ${berries[index % berries.length]} her?`,
    }))

    // OmegaQuote has no unique key, but every seeded quote has its own author, so that is what an
    // existing one is recognised by.
    const existingQuotes = await OmegaQuote
        .where(({ author }) => author.in(quotes.map(quote => quote.author)))
        .select('author')
        .all()
    const existingAuthors = new Set(existingQuotes.map(quote => quote.author))

    // createAndCount keeps the insertion order, so the quotes are still listed in the order above.
    await OmegaQuote.createAndCount(quotes
        .filter(quote => !existingAuthors.has(quote.author))
        .map(quote => ({ ...quote, userPosterId: user.id })))
})
