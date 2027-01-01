import { activeMembersOf } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { bulshitOperations } from '@/services/bulshit/operations'
import { companyOperations } from '@/services/careers/companies/operations'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { dynamicImageOperations } from '@/services/images/dynamic/operations'
import { eventOperations } from '@/services/events/operations'
import { imageOperations } from '@/services/images/subservice/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'
import { lockerOperations } from '@/services/lockers/operations'
import { newsOperations } from '@/services/news/operations'
import { omegaquoteOperations } from '@/services/omegaquotes/operations'
import { userOperations } from '@/services/users/operations'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { Page } from '@/lib/paging/types'
import type { CompanySponsorTier } from '@/prisma-generated-pn-types'
import type { UserCursor, UserDetails } from '@/services/users/types'

type PageAfter<Cursor> = Page<number, Cursor>

const PAGE_SIZE = 2
/** The days since each row was made. Several are of the same time, so the last key of the order decides between them. */
const ages = [3, 1, 2, 2, 2, 1, 4]
const daysAgo = (days: number) => new Date(Date.UTC(2026, 0, 31 - days))

let userId: number

beforeAll(async () => {
    userId = (await createUser('sidevis', 'Side', 'Vis')).id
})

describe('a list goes on when the last row of each page is deleted before the next is read', () => {
    test('the bulshit', async () => {
        await prisma.bulshit.createMany({
            data: ages.map(age => ({ quote: 'Sitat', bulshitPosterId: userId, timestamp: daysAgo(age) })),
        })
        await expectToGoOn({
            read: (page: PageAfter<{ timestamp: Date, id: number }>) => bulshitOperations.readPage.internalCall({
                params: { paging: { page, details: undefined } },
            }),
            cursorOf: ({ timestamp, id }) => ({ timestamp, id }),
            remove: id => prisma.bulshit.delete({ where: { id } }),
        })
    })

    test('the omegaquotes', async () => {
        await prisma.omegaQuote.createMany({
            data: ages.map(age => ({ quote: 'Sitat', author: 'Noen', userPosterId: userId, timestamp: daysAgo(age) })),
        })
        await expectToGoOn({
            read: (page: PageAfter<{ timestamp: Date, id: number }>) => omegaquoteOperations.readPage.internalCall({
                params: { paging: { page, details: undefined } },
            }),
            cursorOf: ({ timestamp, id }) => ({ timestamp, id }),
            remove: id => prisma.omegaQuote.delete({ where: { id } }),
        })
    })

    test('the lockers', async () => {
        const location = { building: 'Testblokka', floor: 1 }
        await prisma.lockerLocation.create({ data: location })
        await prisma.locker.createMany({ data: ages.map((_, index) => ({ ...location, id: 900000 + index })) })
        await expectToGoOn({
            read: (page: PageAfter<{ id: number }>) => lockerOperations.readPage.internalCall({
                params: { paging: { page, details: undefined } },
            }),
            cursorOf: ({ id }) => ({ id }),
            remove: id => lockerOperations.destroy.internalCall({ params: { id } }),
        })
    })

    test('the ledger accounts of a type', async () => {
        await prisma.ledgerAccount.createMany({ data: ages.map(age => ({ type: 'GROUP', createdAt: daysAgo(age) })) })
        await expectToGoOn({
            read: (page: PageAfter<{ createdAt: Date, id: number }>) => ledgerAccountOperations.readPage.internalCall({
                params: { paging: { page, details: { accountType: 'GROUP' } } },
            }),
            cursorOf: ({ createdAt, id }) => ({ createdAt, id }),
            remove: id => prisma.ledgerAccount.delete({ where: { id } }),
        })
    })

    test('the transactions of a ledger account', async () => {
        const { id: accountId } = await prisma.ledgerAccount.create({ data: { type: 'USER' } })
        for (const age of ages) {
            await prisma.ledgerTransaction.create({
                data: {
                    purpose: 'CABIN_BOOKING',
                    state: 'PENDING',
                    createdAt: daysAgo(age),
                    ledgerEntries: { create: { ledgerAccountId: accountId, funds: 100, fees: 0 } },
                },
            })
        }
        await expectToGoOn({
            read: (page: PageAfter<{ createdAt: Date, id: number }>) => ledgerTransactionOperations.readPage.internalCall({
                params: { paging: { page, details: { accountId } } },
            }),
            cursorOf: ({ createdAt, id }) => ({ createdAt, id }),
            remove: async id => {
                await prisma.ledgerEntry.deleteMany({ where: { ledgerTransactionId: id } })
                await prisma.ledgerTransaction.delete({ where: { id } })
            },
        })
    })

    test('the image collections', async () => {
        const { id: groupId } = await prisma.group.create({
            data: { groupType: 'MANUAL_GROUP', order: 1, manualGroup: { create: { name: 'Sider', shortName: 'sider' } } },
        })
        for (let index = 0; index < ages.length; index++) {
            const { id } = await dynamicImageOperations.createCollection.internalCall({
                data: {
                    collectionName: `Album ${index}`,
                    collectionDescription: 'Laget av testen',
                    visibilityAdminRequirements: [{ conditions: [activeMembersOf(groupId)] }],
                },
            })
            await prisma.imageCollection.update({ where: { id }, data: { createdAt: daysAgo(ages[index]) } })
        }
        const { readCollectionPage } = dynamicImageOperations
        await expectToGoOn({
            read: (page: PageAfter<{ createdAt: Date, name: string }>) => readCollectionPage.internalCall({
                params: { paging: { page, details: { showOnlyCollectionsSessionAdministrates: false } } },
            }),
            cursorOf: ({ createdAt, name }) => ({ createdAt, name }),
            remove: id => imageOperations.destroyCollection.internalCall({ params: { collectionId: id } }),
        })
    }, 30_000)

    test('the archived events', async () => {
        for (let index = 0; index < ages.length; index++) {
            const eventStart = daysAgo(ages[index])
            await eventOperations.create.internalCall({
                params: {},
                data: {
                    kind: 'ORDINARY',
                    name: `Sidevis ${index}`,
                    location: 'Lophtet',
                    eventStart,
                    eventEnd: eventStart,
                    visibilityAdminRequirements: [{ conditions: [] }],
                },
            })
        }
        await expectToGoOn({
            read: (page: PageAfter<{ eventStart: Date, id: number }>) => eventOperations.readManyArchivedPage.internalCall({
                params: { paging: { page, details: { name: 'Sidevis', tags: null, kinds: ['ORDINARY'] } } },
            }),
            cursorOf: ({ eventStart, id }) => ({ eventStart, id }),
            remove: id => eventOperations.destroy.internalCall({ params: { id } }),
        })
    }, 30_000)

    test('the old news', async () => {
        for (let index = 0; index < ages.length; index++) {
            const { articleId } = await newsOperations.create.internalCall({
                data: {
                    name: `Sidevis ${index}`,
                    description: '',
                    endDateTime: daysAgo(0),
                    visibilityAdminRequirements: [{ conditions: [] }],
                },
            })
            await prisma.article.update({ where: { id: articleId }, data: { createdAt: daysAgo(ages[index]) } })
        }
        await expectToGoOn({
            read: (page: PageAfter<{ articleCreatedAt: Date, id: number }>) => newsOperations.readOldPage.internalCall({
                params: { paging: { page, details: undefined } },
            }),
            cursorOf: ({ article, id }) => ({ articleCreatedAt: article.createdAt, id }),
            remove: id => newsOperations.destroy.internalCall({ params: { id } }),
        })
    }, 30_000)

    test('the companies, of every tier', async () => {
        const tiers: CompanySponsorTier[] = ['NONE', 'SPONSOR', 'MAIN', 'NONE', 'SPONSOR', 'NONE', 'SPONSOR']
        await prisma.company.createMany({
            data: tiers.map((sponsorTier, index) => ({ name: `Sidevis ${index}`, description: '', sponsorTier })),
        })
        await expectToGoOn({
            read: (page: PageAfter<{ sponsorTier: CompanySponsorTier, id: number }>) => (
                companyOperations.readPage.internalCall({ params: { paging: { page, details: { name: 'Sidevis' } } } })
            ),
            cursorOf: ({ sponsorTier, id }) => ({ sponsorTier, id }),
            remove: id => companyOperations.destroy.internalCall({ params: { id } }),
        })
    })

    test('the inactive job ads', async () => {
        const company = await prisma.company.create({ data: { name: 'Utlyser AS', description: '' } })
        for (let index = 0; index < ages.length; index++) {
            const { id } = await jobAdOperations.create.internalCall({
                data: {
                    articleName: `Sidevis ${index}`,
                    companyId: company.id,
                    description: '',
                    type: 'FULL_TIME',
                    deadlineKind: 'DATE',
                    applicationDeadline: daysAgo(0),
                },
            })
            await prisma.jobAd.update({ where: { id }, data: { archived: true } })
        }
        await expectToGoOn({
            read: (page: PageAfter<{ id: number }>) => jobAdOperations.readInactivePage.internalCall({
                params: { paging: { page, details: { name: 'Sidevis', type: null } } },
            }),
            cursorOf: ({ id }) => ({ id }),
            remove: id => jobAdOperations.destroy.internalCall({ params: { id } }),
        })
    }, 30_000)

    const sorts: UserDetails['sort'][] = [
        undefined,
        { field: 'name', direction: 'desc' },
        { field: 'username', direction: 'asc' },
        { field: 'username', direction: 'desc' },
    ]
    test.each(sorts)('the users, sorted by %j', async sort => {
        const names = [
            ['Kari', 'Listesen'], ['Ola', 'Listesen'], ['Ola', 'Listesen'], ['Ola', 'Listesen'], ['Per', 'Alisten'],
        ]
        const prefix = `${sort?.field}${sort?.direction}`
        for (let index = 0; index < names.length; index++) {
            await createUser(`${prefix}${(index * 3) % names.length}`, names[index][0], names[index][1])
        }
        await expectToGoOn({
            read: (page: PageAfter<UserCursor>) => userOperations.readUnarchivedPage.internalCall({
                params: { paging: { page, details: { partOfName: prefix, groups: [], sort } } },
            }),
            cursorOf: ({ lastname, firstname, username }) => ({ lastname, firstname, username }),
            remove: id => prisma.user.delete({ where: { id } }),
        })
    })
})

async function expectToGoOn<Row extends { id: number }, Cursor>({ read, cursorOf, remove }: {
    read: (page: PageAfter<Cursor>) => Promise<Row[]>,
    cursorOf: (last: Row) => Cursor,
    remove: (id: number) => Promise<unknown>,
}) {
    const all = await read({ pageSize: 100, page: 0, cursor: null })
    expect(all.length).toBeGreaterThan(2 * PAGE_SIZE)

    const shown: number[] = []
    let rows = await read({ pageSize: PAGE_SIZE, page: 0, cursor: null })
    for (let page = 1; rows.length > 0; page++) {
        shown.push(...rows.map(row => row.id))
        const last = rows[rows.length - 1]
        await remove(last.id)
        rows = await read({ pageSize: PAGE_SIZE, page, cursor: cursorOf(last) })
    }
    expect(shown).toEqual(all.map(row => row.id))
}

function createUser(username: string, firstname: string, lastname: string) {
    return userOperations.create.internalCall({
        data: { username, email: `${username}@omega.ntnu.no`, firstname, lastname },
    })
}
