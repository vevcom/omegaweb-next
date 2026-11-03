import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import type { PrismaClient } from '@/prisma-generated-pn-client'

// Harambe receives these lists' aliases, so the dev login has inboxes to open. Vevcom holds
// stripe@, which gets no mails, to show an empty inbox.
const harambesMailingLists = ['Hovedstyret', 'Vevcom']
const aliasesWithMail = ['hs', 'vevcom', 'ombul']

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000)

function exampleMails(address: string) {
    return [
        {
            fromName: 'Kari Nordmann',
            fromAddress: 'kari.nordmann@example.com',
            to: [address],
            cc: [],
            subject: 'Spørsmål om leie av lokaler',
            textBody: 'Hei!\n\nVi lurer på om det er mulig å leie Lophtet en fredag i november. '
                + 'Vi er rundt 40 personer.\n\nMvh\nKari',
            receivedAt: hoursAgo(2),
        },
        {
            fromName: 'Bedrift AS',
            fromAddress: 'hr@bedrift.example',
            to: [address],
            cc: ['kontakt@example.org'],
            subject: 'Bedriftspresentasjon våren 2027',
            textBody: 'Hei,\n\nVi ønsker å holde en bedriftspresentasjon for dere i februar. '
                + 'Hvilke datoer passer?\n\nVennlig hilsen\nBedrift AS',
            receivedAt: hoursAgo(5),
        },
        {
            fromName: 'Linjeforeningsrådet',
            fromAddress: 'post@example.org',
            to: [address, 'andre@example.org'],
            cc: [],
            subject: 'Innkalling til møte 24. oktober',
            textBody: 'Vedlagt finner dere innkalling og sakliste for neste møte.',
            htmlBody: '<h2 style="color:#0a5">Innkalling</h2><p>Vedlagt finner dere <b>innkalling</b> '
                + 'og sakliste for neste møte.</p><ul><li>Sak 1: Budsjett</li><li>Sak 2: Eventuelt</li></ul>',
            receivedAt: hoursAgo(26),
            attachments: {
                create: [{
                    filename: 'innkalling.pdf',
                    contentType: 'application/pdf',
                    size: 184_320,
                    fsLocation: `dev-seed-${address}-innkalling.pdf`,
                }],
            },
        },
    ]
}

export const seedDevInboundMail = defineSeedOperation(async (prisma: PrismaClient) => {
    const harambe = await prisma.user.findUnique({
        where: { email: 'harambe@harambesen.io' },
        select: { id: true },
    })
    if (harambe) {
        const mailingLists = await prisma.mailingList.findMany({
            where: { name: { in: harambesMailingLists } },
            select: { id: true },
        })
        await prisma.mailingListUser.createMany({
            data: mailingLists.map(mailingList => ({ mailingListId: mailingList.id, userId: harambe.id })),
            skipDuplicates: true,
        })
    }

    const aliases = await prisma.mailAlias.findMany({
        where: { address: { in: aliasesWithMail.map(name => `${name}@${process.env.EMAIL_DOMAIN}`) } },
        select: { id: true, address: true, _count: { select: { inboundMails: true } } },
    })

    // Only an empty inbox is filled, so seeding again doesn't pile up copies.
    for (const alias of aliases.filter(mailAlias => mailAlias._count.inboundMails === 0)) {
        for (const mail of exampleMails(alias.address)) {
            await prisma.inboundMail.create({ data: { ...mail, mailAliasId: alias.id } })
        }
    }
})
