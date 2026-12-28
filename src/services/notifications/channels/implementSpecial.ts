import '@ow-server-only'
import { notificationChannelOperations } from './subservice/operations'
import { notificationChannelContract, notificationChannelOwnerInternalContract } from './subservice/contract'
import { availableNotificationMethodIncluder } from './subservice/constants'
import { noReplyAddress } from '@/services/mail/domains'
import { defineSubOperation } from '@/services/serviceOperation'
import { DomainContext } from '@/lib/sites/context'
import { reserveId } from '@/lib/reserveId'
import { Site } from '@/lib/sites/site'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { ImplementedEntry } from '@/services/serviceContract'
import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'
import type { EventKind, SpecialNotificationChannel } from '@/prisma-generated-pn-types'
import type { ExpandedNotificationChannel, NotificationMethodGeneral } from '@/services/notifications/types'
import type { SpecialChannelAccess } from './specialAccess'

export type SpecialNotificationChannelConfig = {
    name: string,
    description: string,
    availableMethods: NotificationMethodGeneral,
    /** The local part of the channel's mail alias on the root site's mail domain. The noreply alias when left out. */
    alias?: string,
}

/** What is needed of a special channel to put another under it: to read it, creating it when it is missing. */
export type ParentChannel = {
    internal: {
        read: {
            internalCall: (args: { prisma: PrismaPossibleTransaction<false> }) => Promise<ExpandedNotificationChannel>,
        },
    },
}

/**
 * A notification channel the code sends in, owned by the service that implements it, whose entry
 * implementing `readSpecial` says who may read it. `access` says who may subscribe to it and is sent
 * what goes out in it, see access.ts. It is what its config says and nothing on the site changes it:
 * it is created from the config when first read and brought in line with it by the seeder.
 * Notifications are only created in it from server code. Users subscribe to it like any other
 * channel, and the channels of other purposes may be put under it.
 *
 * The root is the one channel without a parent: it is its own. The channel of a kind of event is
 * found by that kind, `eventKind`, in place of a `special`.
 */
export function implementSpecialNotificationChannel<Mark>(readEntry: ReadSpecialEntry<Mark>, {
    parent,
    access,
    config,
    ...key
}: {
    access: SpecialChannelAccess,
    config: SpecialNotificationChannelConfig,
} & ({
    special: 'ROOT',
    parent?: undefined,
} | {
    special: Exclude<SpecialNotificationChannel, 'ROOT'>,
    parent: ParentChannel,
} | {
    eventKind: EventKind,
    parent: ParentChannel,
})) {
    const readParentId = async (prisma: PrismaPossibleTransaction<false>): Promise<number> =>
        (await parent!.internal.read.internalCall({ prisma })).id

    const generateFromConfig = defineSubOperation(notificationChannelOwnerInternalContract.generateFromConfig, {
        read: false,
        operation: async ({ prisma }): Promise<ExpandedNotificationChannel> => {
            const mailAlias = { connect: { address: aliasAddress(config.alias) } }
            const existing = await prisma.notificationChannel.findUnique({
                where: key,
                select: { availableMethodsId: true },
            })
            if (existing) {
                await prisma.notificationMethod.update({
                    where: { id: existing.availableMethodsId },
                    data: config.availableMethods,
                })
                return prisma.notificationChannel.update({
                    where: key,
                    data: {
                        name: config.name,
                        description: config.description,
                        mailAlias,
                        ...(parent ? { parent: { connect: { id: await readParentId(prisma) } } } : {}),
                    },
                    include: availableNotificationMethodIncluder,
                })
            }

            if (!parent) return createRootChannel(prisma, config)

            return prisma.notificationChannel.create({
                data: {
                    purpose: 'SPECIAL',
                    ...key,
                    name: config.name,
                    description: config.description,
                    availableMethods: { create: config.availableMethods },
                    parent: { connect: { id: await readParentId(prisma) } },
                    mailAlias,
                },
                include: availableNotificationMethodIncluder,
            })
        }
    })

    /** The channel, created from the config when it does not exist yet. */
    const read = defineSubOperation(notificationChannelOwnerInternalContract.read, {
        read: true,
        operation: async ({ prisma }): Promise<ExpandedNotificationChannel> => {
            const channel = await prisma.notificationChannel.findUnique({
                where: key,
                include: availableNotificationMethodIncluder,
            })
            return channel ?? await generateFromConfig.internalCall({ prisma })
        },
    })

    const createNotification = defineSubOperation(notificationChannelOwnerInternalContract.createNotification, {
        read: false,
        operation: async ({ prisma, data }) => notificationChannelOperations.createNotification.internalCall({
            params: {
                channelId: (await read.internalCall({ prisma })).id,
            },
            data,
        })
    })

    return {
        access,

        internal: {
            read,
            generateFromConfig,
            createNotification,
        },

        read: defineSubOperation(notificationChannelContract.readSpecial, {
            read: true,
            operation: ({ prisma }) => read.internalCall({ prisma }),
        }).implement(readEntry, { ownershipCheck: () => true }),
    } as const
}

/** An owner's entry for reading its special channel, whose authorizer needs no data. */
type ReadSpecialEntry<Mark> =
    ImplementedEntry<typeof notificationChannelContract.readSpecial, Mark, AuthorizerNeedingNoData, undefined>

type AuthorizerNeedingNoData = RequireBuilder<
    Record<never, never>,
    never,
    UserGuaranteeOption,
    UserGuaranteeOption
>

export type SpecialNotificationChannelImplementation = ReturnType<typeof implementSpecialNotificationChannel>

function aliasAddress(alias: string | undefined): string {
    return alias === undefined ? noReplyAddress() : `${alias}@${DomainContext.mailDomainOf(Site.root)}`
}

async function createRootChannel(
    prisma: PrismaPossibleTransaction<false>,
    config: SpecialNotificationChannelConfig,
): Promise<ExpandedNotificationChannel> {
    // The root is its own parent, so its id has to be known before it is inserted.
    const id = await reserveId(prisma, 'NotificationChannel')

    // Scalar foreign keys throughout, since parentId cannot be given as a connect - the parent
    // does not exist until this very insert - and prisma will not mix scalar keys with nested writes.
    const [availableMethods, mailAlias] = await Promise.all([
        prisma.notificationMethod.create({ data: config.availableMethods }),
        prisma.mailAlias.findUniqueOrThrow({ where: { address: aliasAddress(config.alias) } }),
    ])

    return prisma.notificationChannel.create({
        data: {
            id,
            parentId: id,
            name: config.name,
            description: config.description,
            purpose: 'SPECIAL',
            special: 'ROOT',
            availableMethodsId: availableMethods.id,
            mailAliasId: mailAlias.id,
        },
        include: availableNotificationMethodIncluder,
    })
}
