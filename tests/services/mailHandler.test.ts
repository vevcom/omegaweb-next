import { waitUntil } from 'tests/utils'
import { roundWaitMs, sendThrough, startFakeMailServer } from 'tests/fakeMailServer'
import { bulkMailRetry } from '@/services/mail/send/constants'
import { afterEach, describe, expect, jest, test } from '@jest/globals'

let server: Awaited<ReturnType<typeof startFakeMailServer>>
let sending: Awaited<ReturnType<typeof sendThrough>>

async function start(options: Parameters<typeof startFakeMailServer>[0]) {
    server = await startFakeMailServer(options)
    sending = await sendThrough(server)
    return sending.handler
}

afterEach(async () => {
    jest.restoreAllMocks()
    sending.close()
    await server.stop()
})

describe('a sending is answered once the mail server has taken or refused its mails', () => {
    test('also while other mails are under way', async () => {
        const handler = await start({ delayMs: 20 })
        const others = handler.sendBulkMail(mailsTo('other', 30))

        expect(await handler.sendBulkMail(mailsTo('mine', 5))).toEqual({ taken: 5, refused: 0, notNow: [] })
        expect(server.taken.filter(address => address.startsWith('mine'))).toHaveLength(5)

        expect(await others).toEqual({ taken: 30, refused: 0, notNow: [] })
        expect(new Set(server.taken).size).toBe(35)
    })

    test('with an error to each whose mails were lost with the mail server', async () => {
        const handler = await start({ delayMs: 20 })
        const answers = Promise.allSettled([
            handler.sendBulkMail(mailsTo('other', 30)),
            handler.sendBulkMail(mailsTo('mine', 5)),
            handler.sendSingleMail(mailsTo('single', 1)[0]),
        ])

        await server.stop()

        expect((await answers).map(({ status }) => status)).toEqual(['rejected', 'rejected', 'rejected'])
    })

    test('with an error when the server is lost once it has taken some of them', async () => {
        const handler = await start({ delayMs: 20 })
        const [answer] = await Promise.all([
            Promise.allSettled([handler.sendBulkMail(mailsTo('mine', 30))]),
            waitUntil(() => server.taken.length > 4).then(() => server.stop()),
        ])

        expect(server.taken.length).toBeLessThan(30)
        expect(answer[0].status).toBe('rejected')
    })

    test('with how many it refused for good, each tried once', async () => {
        const handler = await start({
            refusal: address => (address === 'mine1@example.com' ? '550 no such address' : undefined),
        })

        expect(await handler.sendBulkMail(mailsTo('mine', 5))).toEqual({ taken: 4, refused: 1, notNow: [] })
        expect(await handler.sendBulkMail([mailsTo('mine', 2)[1]])).toEqual({ taken: 0, refused: 1, notNow: [] })
        expect(server.tried).toHaveLength(6)
        await expect(handler.sendSingleMail(mailsTo('mine', 2)[1])).rejects.toThrow('no such address')
    })

    test('and a single mail does not wait for those sent to many', async () => {
        const handler = await start({ delayMs: 20 })
        const others = handler.sendBulkMail(mailsTo('other', 60))

        await handler.sendSingleMail(mailsTo('single', 1)[0])

        expect(server.taken.length).toBeLessThan(30)
        await others
    })
})

describe('of several mails, those the mail server answers to try again later', () => {
    test('are tried again until it takes them, and the others are not', async () => {
        const handler = await start({
            refusal: (address, times) => (/[13]@/.test(address) && times < 3 ? '451 try again later' : undefined),
        })
        const answer = await handler.sendBulkMail(mailsTo('mine', 5))

        expect(server.taken.toSorted()).toEqual(mailsTo('mine', 5).map(mail => mail.to))
        expect(answer).toEqual({ taken: 5, refused: 0, notNow: [] })
    })

    test('are tried again when it had too many connections', async () => {
        const handler = await start({ delayMs: 5, maxConnections: 1 })
        const answer = await handler.sendBulkMail(mailsTo('mine', 10))

        expect(server.taken.toSorted()).toEqual(mailsTo('mine', 10).map(mail => mail.to))
        expect(answer).toEqual({ taken: 10, refused: 0, notNow: [] })
    })

    test('are given to the caller when it never takes them', async () => {
        const handler = await start({
            refusal: address => (address === 'mine1@example.com' ? '451 try again later' : undefined),
        })
        const mails = mailsTo('mine', 5)

        expect(await handler.sendBulkMail(mails)).toEqual({
            taken: 4, refused: 0, notNow: [mails[1]], reason: expect.objectContaining({ responseCode: 451 }),
        })
        expect(server.tried).toHaveLength(8)
    })

    test('are left to the caller at once when it took none, since no one gets a mail twice then', async () => {
        const handler = await start({ refusal: () => '451 try again later' })
        const mails = mailsTo('mine', 5)

        expect(await handler.sendBulkMail(mails)).toMatchObject({ taken: 0, refused: 0, notNow: mails })
        expect(server.tried).toHaveLength(5)
    })

    test('are tried again for as long as it goes on taking some of them', async () => {
        let times = 0
        const handler = await start({ refusal: () => (++times % 3 ? '451 too many' : undefined) })
        const answer = await handler.sendBulkMail(mailsTo('mine', 40))

        expect(server.taken.toSorted()).toEqual(mailsTo('mine', 40).map(mail => mail.to).toSorted())
        expect(answer).toEqual({ taken: 40, refused: 0, notNow: [] })
    })

    test('are tried a few at a time while it takes none', async () => {
        let times = 0
        const handler = await start({ refusal: () => (++times > 5 ? '451 too many' : undefined) })

        expect(await handler.sendBulkMail(mailsTo('mine', 45))).toMatchObject({ taken: 5 })
        expect(server.tried).toHaveLength(45 + 3 * bulkMailRetry.roundSize)
        // Each of those left is tried before one is tried once more.
        expect(new Set(server.tried.slice(45)).size).toBe(30)
    })

    test('are tried in rounds that double while it takes them all', async () => {
        let times = 0
        const handler = await start({ refusal: () => (++times > 5 && times <= 45 ? '451 too many' : undefined) })
        const waits = jest.spyOn(global, 'setTimeout')
        const answer = await handler.sendBulkMail(mailsTo('mine', 45))
        const rounds = waits.mock.calls.filter(([, ms]) => ms === roundWaitMs)
        waits.mockRestore()

        expect(answer).toEqual({ taken: 45, refused: 0, notNow: [] })
        // Of 10, 20 and the last 10.
        expect(rounds).toHaveLength(3)
    })

    test('are not tried again once the call has gone on for long enough', async () => {
        let times = 0
        const handler = await start({ refusal: () => (++times % 3 ? '451 too many' : undefined) })
        passTimeOnceTried(9)

        expect(await handler.sendBulkMail(mailsTo('mine', 9))).toMatchObject({ taken: 3 })
        expect(server.tried).toHaveLength(9)
    })
})

test('mails not begun once a call has gone on for long enough are left to its caller, and none is sent twice', async () => {
    const handler = await start({})
    passTimeOnceTried(20)
    const { taken, notNow } = await handler.sendBulkMail(mailsTo('mine', 60))

    expect(notNow.length).toBeGreaterThan(0)
    expect(taken + notNow.length).toBe(60)
    expect(server.tried).toHaveLength(taken)

    jest.restoreAllMocks()
    await handler.sendBulkMail(notNow)
    expect(server.taken.toSorted()).toEqual(mailsTo('mine', 60).map(mail => mail.to).toSorted())
})

test('a mail after one that failed since the transporters could not be made makes them anew', async () => {
    const handler = await start({})
    sending.transports.mockImplementationOnce(() => {
        throw new Error('no transporter')
    })

    await expect(handler.sendSingleMail(mailsTo('first', 1)[0])).rejects.toThrow('no transporter')
    await handler.sendSingleMail(mailsTo('second', 1)[0])

    expect(server.taken).toEqual(['second0@example.com'])
})

/** Moves the clock past the time a call goes on beginning mails, once the server has been asked to take so many. */
function passTimeOnceTried(count: number) {
    const realNow = Date.now
    jest.spyOn(Date, 'now').mockImplementation(() => realNow() + (server.tried.length < count ? 0 : bulkMailRetry.maxMs))
}

function mailsTo(name: string, count: number) {
    return Array.from({ length: count }, (_, index) => ({
        from: 'noreply@omega.ntnu.no',
        to: `${name}${index}@example.com`,
        subject: 'Hei',
        html: '<p>Hei</p>',
    }))
}
