import { allNotificationMethodsOn } from '@/services/notifications/constants'
import { specialNotificationChannelOperations } from '@/services/notifications/channels/special/operations'
import { eventKindNotificationChannels } from '@/services/events/notifications/kindChannels'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { upsert } from '@/seeder/src/upsert'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import type { PrismaClient } from '@/prisma-generated-pn-client'
import type { NotificationMethod } from '@/prisma-generated-pn-types'

type ChannelInfo = {
    name: string
    description: string
    availableMethods: Omit<NotificationMethod, 'id'>
    alias?: string
}

/**
 * The special channels are brought in line with their config, the root first since the others sit
 * under it, and then one at a time, since a channel that sits under another makes it when it is
 * missing. The one of the ordinary events is among both the special ones and those of the kinds.
 * The manual channels below are upserted on their unique name, and an existing one is left
 * untouched: its methods, alias and description are edited through the admin pages.
 */
export const seedNotificationChannels = defineSeedOperation(async (prisma: PrismaClient) => {
    const { ROOT, ...otherSpecials } = specialNotificationChannelOperations.channels
    await ROOT.internal.generateFromConfig.internalCall({ prisma })
    const channelsOfKinds = Object.values(eventKindNotificationChannels)
    for (const channel of [...Object.values(otherSpecials), ...channelsOfKinds]) {
        await channel.internal.generateFromConfig.internalCall({ prisma })
    }

    const channels: ChannelInfo[] = [
        {
            name: 'Informasjon fra HS',
            description: 'Varsling når Hovedstyret vil gi ut informasjon',
            availableMethods: allNotificationMethodsOn,
            alias: 'hs',
        },
        {
            name: 'Merch',
            description: 'Her kommer det varslinger om Omega Merch fra BlaestCom',
            availableMethods: allNotificationMethodsOn,
            alias: 'bleast',
        },
        {
            name: 'Driftsstatus',
            description: 'Her kommer det varslinger dersom noe på veven ikke fungerer, eller ved planlagt vedlikehold',
            availableMethods: allNotificationMethodsOn,
            alias: 'vevcom',
        },
        {
            name: 'Mat på Gløshaugen',
            description: `Her kommer informasjon om når det er vafler på Lophtet eller 
                          noe annen mat i området rundt El-bygget`,
            availableMethods: {
                email: true,
                emailWeekly: false,
                push: true,
            },
        },
        {
            name: 'Diverse',
            description: 'Her kommer informasjon som ellers ikke passer inn i kategoriene',
            availableMethods: allNotificationMethodsOn,
        },
    ]

    const domain = DomainContext.mailDomainOf(Site.root)

    const { NotificationChannel, MailAlias } = prisma8Of(prisma).orm.public
    await Promise.all(channels.map(channel => upsert({
        checkExistence: () => NotificationChannel.where({ name: channel.name }).select('id').first(),
        create: async () => {
            const root = await NotificationChannel.where({ special: 'ROOT' }).select('id').firstOrThrow()
            const mailAlias = await MailAlias
                .where({ address: `${channel.alias ?? 'noreply'}@${domain}` })
                .select('id')
                .firstOrThrow()
            await NotificationChannel.create({
                purpose: 'MANUAL',
                name: channel.name,
                description: channel.description,
                parentId: root.id,
                mailAliasId: mailAlias.id,
                availableMethods: methods => methods.create(channel.availableMethods),
            })
        },
        update: () => {},
    })))
})
