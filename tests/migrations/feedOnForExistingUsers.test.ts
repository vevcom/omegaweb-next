import { prisma } from '@/prisma-pn-client-instance'
import { allNotificationMethodsOff, allNotificationMethodsOn } from '@/services/notifications/constants'
import { expect, test } from '@jest/globals'
import { readFileSync } from 'node:fs'
import type { Prisma, SpecialNotificationChannel } from '@/prisma-generated-pn-types'
import type { NotificationMethodGeneral } from '@/services/notifications/types'

// The suite's database is pushed from the schema and has the column and the table, so only what the migration does to
// the rows is run.
const migration = readFileSync('src/prisma/migrations/20261228160000_notification_feed/migration.sql', 'utf8')
const statements = migration.slice(migration.indexOf('WITH RECURSIVE'))
    .split(/;$/m)
    .filter(statement => statement.trim() !== '')

const feedOnly = { ...allNotificationMethodsOff, feed: true }
const emailOnly = { ...allNotificationMethodsOff, email: true }
const pushOnly = { ...allNotificationMethodsOff, push: true }
const weeklyOnly = { ...allNotificationMethodsOff, emailWeekly: true }

/** `MANUAL` is the seeded channel `manualChannel`. */
type Subscriptions = Partial<Record<SpecialNotificationChannel | 'MANUAL', NotificationMethodGeneral>>

const manualChannel = 'Diverse'

const users: Record<string, { archived?: boolean, before: Subscriptions, after: Subscriptions }> = {
    onRoot: { before: { ROOT: emailOnly }, after: { ROOT: { ...emailOnly, feed: true } } },
    offOnRoot: { before: { ROOT: allNotificationMethodsOff }, after: { ROOT: feedOnly } },
    none: { before: {}, after: { ROOT: feedOnly } },
    archived: { archived: true, before: {}, after: { ROOT: feedOnly } },
    oneMethodOn: {
        before: { EVENT: pushOnly },
        after: { ROOT: feedOnly, EVENT: { ...pushOnly, feed: true } },
    },
    weeklyAlone: {
        before: { EVENT: weeklyOnly },
        after: { ROOT: feedOnly, EVENT: { ...weeklyOnly, feed: true } },
    },
    onManualChannel: {
        before: { MANUAL: emailOnly },
        after: { ROOT: feedOnly, MANUAL: { ...emailOnly, feed: true } },
    },
    allOff: {
        before: { EVENT: allNotificationMethodsOff },
        after: { ROOT: feedOnly, EVENT: allNotificationMethodsOff },
    },
    onChannelWithoutFeed: {
        before: { CHAT: emailOnly, CHAT_DIRECT_AND_GROUP: pushOnly },
        after: { ROOT: feedOnly, CHAT: emailOnly, CHAT_DIRECT_AND_GROUP: pushOnly },
    },
}

test('every user has the feed on for ROOT, and for the other channels as they have the other methods', async () => {
    await inUndoneTransaction(async tx => {
        const offeredAsSeeded = await readOffered(tx)
        await undoMigration(tx)
        const userIds = await createUsers(tx)

        await migrate(tx)

        for (const [name, { after }] of Object.entries(users)) {
            expect({ name, ...await readSubscriptions(tx, userIds[name]) }).toEqual({ name, ...after })
        }
        expect(await readOffered(tx)).toEqual(offeredAsSeeded)

        const rows = await tx.notificationSubscription.findMany({ select: { methodsId: true } })
        expect(new Set(rows.map(row => row.methodsId)).size).toBe(rows.length)
    })
})

test('a database without ROOT is given no subscriptions', async () => {
    await inUndoneTransaction(async tx => {
        await undoMigration(tx)
        const userIds = await createUsers(tx)
        await tx.notificationChannel.update({ where: { special: 'ROOT' }, data: { special: null } })
        const count = await tx.notificationSubscription.count()

        await migrate(tx)

        expect(await tx.notificationSubscription.count()).toBe(count)
        expect(await readSubscriptions(tx, userIds.none)).toEqual({})
    })
})

async function migrate(tx: Prisma.TransactionClient) {
    for (const statement of statements) await tx.$executeRawUnsafe(statement)
}

async function inUndoneTransaction(steps: (tx: Prisma.TransactionClient) => Promise<void>) {
    const undo = new Error('Undone')
    await expect(prisma.$transaction(async tx => {
        await steps(tx)
        throw undo
    })).rejects.toBe(undo)
}

/** The column is made with the feed off in every row. */
async function undoMigration(tx: Prisma.TransactionClient) {
    await tx.notificationMethod.updateMany({ data: { feed: false } })
}

async function createUsers(tx: Prisma.TransactionClient) {
    const channels = await tx.notificationChannel.findMany({ select: { id: true, name: true, special: true } })
    const userIds: Record<string, number> = {}
    for (const [name, { archived, before }] of Object.entries(users)) {
        const username = `feedmigration${name.toLowerCase()}`
        const { id } = await tx.user.create({
            data: {
                username,
                email: `${username}@example.com`,
                firstname: 'Migrasjon',
                lastname: name,
                archived,
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
            },
        })
        for (const [place, methods] of Object.entries(before)) {
            const channel = channels.find(({ name: channelName, special }) => (
                place === 'MANUAL' ? channelName === manualChannel : special === place
            ))
            await tx.notificationSubscription.create({
                data: {
                    user: { connect: { id } },
                    channel: { connect: { id: channel?.id } },
                    methods: { create: methods },
                },
            })
        }
        userIds[name] = id
    }
    return userIds
}

async function readSubscriptions(tx: Prisma.TransactionClient, userId: number) {
    const subscriptions = await tx.notificationSubscription.findMany({
        where: { userId },
        select: { channel: { select: { special: true, purpose: true } }, methods: { select: allNotificationMethodsOn } },
    })
    return Object.fromEntries(subscriptions.map(({ channel, methods }) => [channel.special ?? channel.purpose, methods]))
}

function readOffered(tx: Prisma.TransactionClient) {
    return tx.notificationChannel.findMany({
        select: { name: true, availableMethods: { select: allNotificationMethodsOn } },
        orderBy: { id: 'asc' },
    })
}
