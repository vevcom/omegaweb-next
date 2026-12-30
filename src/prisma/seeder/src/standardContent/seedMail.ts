import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import type { PrismaClient } from '@/prisma-generated-pn-client'

/**
 * Upserts the standard mail aliases (keyed on address) and mailing lists (keyed on name). An
 * existing mailing list is left untouched, including which aliases it holds - those are managed
 * through the admin pages, and an alias removed there should stay removed.
 */
export const seedMail = defineSeedOperation(async (prisma: PrismaClient) => {
    const { MailAlias, MailingList } = prisma8Of(prisma).orm.public
    const DOMAIN = `@${DomainContext.mailDomainOf(Site.root)}`

    const otherAliases = [
        'noreply',
    ]

    const mailingLists = [
        {
            name: 'VevCom',
            aliases: [
                'vevcom',
                'stripe',
            ],
        },
        {
            name: 'Hovedstyret',
            aliases: [
                'hs'
            ],
        },
        {
            name: 'Ombul',
            aliases: [
                'ombul',
            ],
        },
        {
            name: 'Bleast',
            aliases: [
                'bleast',
            ]
        },
        {
            name: 'Contactor',
            aliases: [
                'contactor',
            ]
        },
        {
            name: 'HeutteCom',
            aliases: [
                'heuttecommiteen',
                'heuttebooking',
            ]
        }
    ]

    const allAliases = mailingLists.map(mailingList => mailingList.aliases).flat().concat(otherAliases)

    await Promise.all(Array.from(new Set(allAliases)).map(alias => upsert({
        checkExistence: () => MailAlias.where({ address: alias + DOMAIN }).select('id').first(),
        create: () => MailAlias.create({
            mailAddress: mailAddress => mailAddress.create({ address: alias + DOMAIN }),
            // No one passes it, so the alias is the mail server admins' alone until they hand it over.
            ownerVisibility: visibility => visibility.create({
                requirements: requirements => requirements.create([{}]),
            }),
        }),
        update: () => {},
    })))

    await Promise.all(mailingLists.map(mailingList => upsert({
        checkExistence: () => MailingList.where({ name: mailingList.name }).select('id').first(),
        create: async () => {
            const mailAliases = await Promise.all(mailingList.aliases.map(
                alias => MailAlias.where({ address: alias + DOMAIN }).select('id').firstOrThrow()
            ))
            await MailingList.create({
                name: mailingList.name,
                // The mail server admins' alone, as the aliases are.
                ownerVisibility: visibility => visibility.create({
                    requirements: requirements => requirements.create([{}]),
                }),
                mailAliases: aliases => aliases.create(mailAliases.map(({ id }) => ({ mailAliasId: id }))),
            })
        },
        update: () => {},
    })))
})
