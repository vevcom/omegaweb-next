import { prisma } from '@/prisma-pn-client-instance'
import { loggableError, prismaErrorCodeOf } from '@/prisma/errorCode'
import { preparedOn, prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma8On } from '@/prisma/prisma8/client'
import { Loan } from '@/prisma/prisma8/loan'
import { tablesOfStatement } from '@/prisma/prisma8/tableWatch'
import { onTablesWritten, watchTablesRead } from '@/prisma/tableWatch/watch'
import { Smorekopp } from '@/services/error'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import { Client, Pool } from 'pg'
import { setTimeout } from 'timers/promises'
import type { Prisma8 } from '@/prisma/prisma8/client'
import type { Tables } from '@/prisma/tableWatch/tablesOfQuery'

const accountsNamed = (name: string) => prisma.ledgerAccount.count({ where: { name } })

describe('Prisma 8 beside Prisma 7', () => {
    afterEach(() => {
        jest.restoreAllMocks()
    })

    test('writes in the transaction of Prisma 7, and is undone with it', async () => {
        await expect(prisma.$transaction(async tx => {
            await tx.ledgerAccount.create({ data: { type: 'GROUP', name: 'of seven' } })
            await prisma8Of(tx).orm.public.LedgerAccount.create({ type: 'GROUP', name: 'of eight' })
            expect(await tx.ledgerAccount.count({ where: { name: 'of eight' } })).toBe(1)
            expect(await prisma8Of(tx).orm.public.LedgerAccount.where({ name: 'of seven' }).all()).toHaveLength(1)
            expect(await accountsNamed('of eight')).toBe(0)
            throw new Error('undone')
        })).rejects.toThrow('undone')

        expect(await accountsNamed('of seven')).toBe(0)
        expect(await accountsNamed('of eight')).toBe(0)
    })

    test('leaves out what is undefined in a write', async () => {
        const { Payment } = prisma8Of(prisma).orm.public
        const { id } = await Payment.create({ provider: 'MANUAL', state: undefined, funds: 100, fees: 5 })
        const payment = Payment.whereUnique({ id })
        expect(await payment.firstOrThrow()).toMatchObject({ state: 'PENDING', fees: 5 })

        expect(await Payment.where({ id }).updateAndCount({ state: 'FAILED', fees: undefined })).toBe(1)
        expect(await payment.firstOrThrow()).toMatchObject({ state: 'FAILED', fees: 5 })

        // With nothing to set it finds no row, though there is one.
        expect(await Payment.where({ id }).updateAndCount({ fees: undefined })).toBe(0)
    })

    test('commits with the transaction of Prisma 7', async () => {
        await prisma.$transaction(tx => prisma8Of(tx).orm.public.LedgerAccount.create({ type: 'GROUP', name: 'committed' }))
        expect(await accountsNamed('committed')).toBe(1)
    })

    test('a write of several statements neither commits the transaction nor gives its connection back', async () => {
        const groupId = await groupWithoutAccount()

        await expect(prisma.$transaction(async tx => {
            await createAccountOfGroup(prisma8Of(tx), 'nested', groupId)
            expect(await accountsNamed('nested')).toBe(0)
            await tx.ledgerAccount.create({ data: { type: 'GROUP', name: 'after nested' } })
            throw new Error('undone')
        })).rejects.toThrow('undone')

        expect(await accountsNamed('nested')).toBe(0)
        expect(await accountsNamed('after nested')).toBe(0)
    })

    test('a transaction with calls of both sends nothing but the calls and its own beginning and end', async () => {
        const sent = jest.spyOn(Client.prototype, 'query')
        await prisma.$transaction(async tx => {
            await tx.ledgerAccount.count()
            await prisma8Of(tx).orm.public.LedgerAccount.limit(1).all()
        })
        expect(sent).toHaveBeenCalledTimes(4)
    })

    test('throws what the work threw, also beside a write of several statements still under way', async () => {
        const groupId = await groupWithoutAccount()
        const refusal = new Smorekopp('BAD PARAMETERS', 'Nei.')

        await expect(prisma.$transaction(async tx => {
            const { LedgerAccount } = prisma8Of(tx).orm.public
            const savepointSet = Promise.withResolvers<void>()
            const nested = LedgerAccount.create({
                type: 'GROUP',
                name: 'beside a refusal',
                groups: groups => {
                    savepointSet.resolve()
                    return groups.create([{ groupId }])
                },
            })
            await Promise.all([nested, savepointSet.promise.then(() => Promise.reject(refusal))])
        })).rejects.toBe(refusal)
        expect(await accountsNamed('beside a refusal')).toBe(0)
    })

    test('writes nothing once the time of the transaction has run out', async () => {
        const goingOn = Promise.withResolvers<unknown>()
        const transaction = prisma.$transaction(async tx => {
            await setTimeout(300)
            const late = prisma8Of(tx).orm.public.LedgerAccount.create({ type: 'GROUP', name: 'late' })
            goingOn.resolve(late.then(() => 'written', prismaErrorCodeOf))
            await late
        }, { timeout: 100 })

        await expect(transaction).rejects.toThrow()
        expect(await goingOn.promise).toBe('P2028')
        expect(await accountsNamed('late')).toBe(0)
    })

    test('a write of several statements that the time runs out under has the code for it', async () => {
        const groupId = await groupWithoutAccount()
        const lockTaken = Promise.withResolvers<void>()
        const holdingTheSecondInsert = prisma.$transaction(async tx => {
            await tx.$executeRaw`LOCK TABLE "GroupLedgerAccount" IN EXCLUSIVE MODE`
            lockTaken.resolve()
            await setTimeout(400)
        })
        await lockTaken.promise
        const goingOn = Promise.withResolvers<unknown>()
        const transaction = prisma.$transaction(async tx => {
            const late = createAccountOfGroup(prisma8Of(tx), 'late nested', groupId)
            goingOn.resolve(late.then(() => 'written', prismaErrorCodeOf))
            await late
        }, { timeout: 100 })

        await expect(transaction).rejects.toThrow()
        await holdingTheSecondInsert
        expect(await goingOn.promise).toBe('P2028')
        expect(await accountsNamed('late nested')).toBe(0)
    })

    test('a loan sends no beginning or end of a transaction, and refuses one it does not know', async () => {
        const sent: unknown[] = []
        const connection = new Client()
        jest.spyOn(connection, 'query').mockImplementation(query => {
            sent.push(query)
        })
        const loan = new Loan(connection)

        for (const known of ['BEGIN', 'COMMIT', 'ROLLBACK']) {
            await loan.query(known)
            await loan.query({ text: known })
        }
        for (const unknown of [
            'commit', 'COMMIT;', 'END', 'ABORT', 'ROLLBACK WORK', 'START TRANSACTION', 'BEGIN ISOLATION LEVEL SERIALIZABLE',
            'COMMIT PREPARED \'a\'', '/* 8 */ COMMIT', '-- 8\nCOMMIT',
        ]) {
            await expect(loan.query(unknown)).rejects.toThrow('may not end the transaction')
            await expect(loan.query({ text: unknown })).rejects.toThrow('may not end the transaction')
        }
        expect(sent).toEqual([])

        const passed = ['SAVEPOINT a', 'RELEASE SAVEPOINT a', 'ROLLBACK TO SAVEPOINT a', 'ROLLBACK WORK TO a', 'SELECT 1']
        for (const statement of passed) await loan.query(statement)
        expect(sent).toEqual(passed)

        const prepared = { name: 'prepared_1', text: 'SELECT $1', values: [1] }
        await loan.query(prepared)
        expect(sent.at(-1)).toEqual({ ...prepared, name: 'loan_prepared_1' })
    })

    test('refuses a client kept from a transaction that has ended, and one it does not know', async () => {
        const kept = await prisma.$transaction(tx => Promise.resolve(prisma8Of(tx)))
        await expect(kept.orm.public.LedgerAccount.create({ type: 'GROUP', name: 'kept' })).rejects.toThrow()
        expect(await accountsNamed('kept')).toBe(0)

        expect(() => prisma8Of(prisma.$extends({}))).toThrow()
    })

    test('transactions at the same time each have their own connection', async () => {
        const names = Array.from({ length: 20 }, (_, index) => `at once ${index}`)
        await Promise.all(names.map((name, index) => prisma.$transaction(async tx => {
            await prisma8Of(tx).orm.public.LedgerAccount.create({ type: 'GROUP', name })
            const mine = await prisma8Of(tx).orm.public.LedgerAccount.where(account => account.name.in(names)).all()
            expect(mine.some(account => account.name === name)).toBe(true)
            if (index % 2) throw new Error('undone')
        }).catch(() => undefined)))
        expect(await prisma.ledgerAccount.count({ where: { name: { in: names } } })).toBe(10)
    })

    test('its errors have the codes of Prisma 7', async () => {
        const { LedgerAccount, GroupLedgerAccount, OmegaOrder } = prisma8Of(prisma).orm.public
        const { order } = await prisma.omegaOrder.findFirstOrThrow()
        const codeOf = (call: Promise<unknown>) => call.then(() => 'no error', prismaErrorCodeOf)

        expect(await codeOf(OmegaOrder.create({ order }))).toBe('P2002')
        expect(await codeOf(GroupLedgerAccount.create({ groupId: -1, ledgerAccountId: -1 }))).toBe('P2003')
        expect(await codeOf(LedgerAccount.whereUnique({ id: -1 }).firstOrThrow())).toBe('P2025')

        const refused: unknown = await OmegaOrder.create({ order }).then(() => undefined, (error: unknown) => error)
        expect(JSON.stringify(refused)).toContain(`(${order})`)
        expect(JSON.stringify(loggableError(refused))).not.toContain(`(${order})`)
        expect(loggableError(refused)).toHaveProperty('cause')
    })

    test('tells the watch what it reads, and what it writes once the transaction has committed', async () => {
        const { result, seen } = watchTablesRead(
            async () => await prisma8Of(prisma).orm.public.LedgerAccount.include('groups').all()
        )
        await result
        expect(Array.from(seen.tables).sort()).toEqual(['GroupLedgerAccount', 'LedgerAccount'])

        const written: Tables[] = []
        const stop = onTablesWritten(tables => written.push(tables))
        await prisma.$transaction(async tx => {
            await prisma8Of(tx).orm.public.LedgerAccount.create({ type: 'GROUP', name: 'watched' })
            expect(written).toEqual([])
        })
        await prisma8Of(prisma).orm.public.LedgerAccount.where({ name: 'watched' }).deleteAndCount()
        stop()
        expect(written.map(tables => Array.from(tables).includes('LedgerAccount'))).toEqual([true, true])
        expect(Array.from(written[1])).toContain('GroupLedgerAccount')
    })

    test('a prepared read stands where it is run, and tells the watch what it reads', async () => {
        const named = await prisma8Of(prisma).prepare({ name: 'pg/text@1' }, ({ name }) => (
            prisma8Of(prisma).orm.public.LedgerAccount.where(account => account.name.eq(name)).prepared.all()
        ))
        const read = async (client: object) => (await named.query(preparedOn(client), { name: 'prepared' })).length

        await prisma.$transaction(async tx => {
            await tx.ledgerAccount.create({ data: { type: 'GROUP', name: 'prepared' } })
            expect(await read(tx)).toBe(1)
            expect(await read(prisma)).toBe(0)
        })
        const { result, seen } = watchTablesRead(() => read(prisma))
        expect(await result).toBe(1)
        expect(Array.from(seen.tables)).toEqual(['LedgerAccount'])
    })

    test('two prepared reads may be run in one order in transactions and in the other outside them', async () => {
        const prepared = (field: 'name' | 'payoutAccountNumber') => prisma8Of(prisma).prepare({}, () => (
            prisma8Of(prisma).orm.public.LedgerAccount.select(field).limit(1).prepared.all()
        ))
        const [one, other] = [await prepared('name'), await prepared('payoutAccountNumber')]
        const onEveryConnection = Array.from({ length: 20 })

        await Promise.all(onEveryConnection.map(async () => await one.query(preparedOn(prisma), {})))
        await Promise.all(onEveryConnection.map(() => prisma.$transaction(async tx => {
            await other.query(preparedOn(tx), {})
            await one.query(preparedOn(tx), {})
        })))
        await expect(other.query(preparedOn(prisma), {})).resolves.toBeDefined()
    })

    test('tells of a write of several statements when others see it', async () => {
        const groupId = await groupWithoutAccount()
        const seenWhenTold: number[] = []
        const stop = onTablesWritten(async () => {
            seenWhenTold.push(await accountsNamed('nested on the root'))
        })
        await createAccountOfGroup(prisma8Of(prisma), 'nested on the root', groupId)
        stop()
        expect(seenWhenTold).toEqual([1])
    })

    test('tells of what an upsert that changes a key rewrites in other tables', async () => {
        const { MailAddress } = prisma8Of(prisma).orm.public
        await prisma.mailAddress.create({ data: { address: 'before@upsert.test' } })
        const written: Tables[] = []
        const stop = onTablesWritten(tables => written.push(tables))
        await MailAddress.upsert({
            create: { address: 'before@upsert.test', updatedAt: new Date() },
            update: { address: 'after@upsert.test' },
            conflictOn: ['address'],
        })
        stop()
        expect(await prisma.mailAddress.count({ where: { address: 'after@upsert.test' } })).toBe(1)
        expect(written.flatMap(tables => Array.from(tables))).toEqual(expect.arrayContaining(['MailAddress', 'MailAlias']))
    })

    test('knows that a statement on a join table writes that table', () => {
        for (const kind of ['insert', 'update', 'delete']) {
            const ast = { kind, table: { kind: 'table-source', name: '_userFlairs' } }
            expect(tablesOfStatement(ast).written).toEqual(new Set(['_userFlairs']))
        }
    })

    test('refuses to start on another schema than the one it reads', () => {
        const before = process.env.DB_SCHEMA
        process.env.DB_SCHEMA = 'another'
        try {
            expect(() => prisma8On(new Pool())).toThrow('DB_SCHEMA')
        } finally {
            if (before === undefined) Reflect.deleteProperty(process.env, 'DB_SCHEMA')
            else process.env.DB_SCHEMA = before
        }
    })

    test('does not know what a raw fragment reads', async () => {
        const prisma8 = prisma8Of(prisma)
        const { result, seen } = watchTablesRead(async () => await prisma8.query(
            prisma8.sql.public.OmegaQuote.select('id')
                .where((_fields, functions) => functions.raw`EXISTS (SELECT 1 FROM "User")`.returns('pg/bool@1'))
                .build()
        ))
        await result
        expect(seen.tables).toBe('unknown')
    })
})

async function groupWithoutAccount() {
    const { id } = await prisma.group.findFirstOrThrow({ where: { ledgerAccounts: { none: {} } } })
    return id
}

function createAccountOfGroup(prisma8: Prisma8, name: string, groupId: number) {
    return prisma8.orm.public.LedgerAccount.create({
        type: 'GROUP',
        name,
        groups: groups => groups.create([{ groupId }]),
    })
}
