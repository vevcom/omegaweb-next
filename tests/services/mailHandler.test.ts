import { waitUntil } from 'tests/utils'
import { roundWaitMs, sendThrough, startFakeMailServer } from 'tests/fakeMailServer'
import { bulkMailRetry, MAX_CONNECTIONS } from '@/services/mail/send/constants'
import { afterEach, describe, expect, jest, test } from '@jest/globals'

let server: Awaited<ReturnType<typeof startFakeMailServer>>
let sending: Awaited<ReturnType<typeof sendThrough>>

async function start(
    options: Parameters<typeof startFakeMailServer>[0],
    pace?: Parameters<typeof sendThrough>[1],
) {
    server = await startFakeMailServer(options)
    sending = await sendThrough(server, pace)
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

        expect(await handler.sendBulkMail(mailsTo('mine', 5))).toMatchObject({ taken: 5, refused: 0, notNow: [] })
        expect(server.taken.filter(address => address.startsWith('mine'))).toHaveLength(5)

        expect(await others).toMatchObject({ taken: 30, refused: 0, notNow: [] })
        expect(new Set(server.taken).size).toBe(35)
    })

    test('to each whose mails were not sent since the mail server went away', async () => {
        const handler = await start({ delayMs: 20 })
        const answers = Promise.allSettled([
            handler.sendBulkMail(mailsTo('other', 30)),
            handler.sendBulkMail(mailsTo('mine', 5)),
            handler.sendSingleMail(mailsTo('single', 1)[0]),
        ])

        await server.stop()

        const [others, mine, single] = await answers
        const nothing = { taken: 0, lost: 0, isAway: true }
        expect(others).toMatchObject({ value: { ...nothing, notNow: { length: 30 } } })
        expect(mine).toMatchObject({ value: { ...nothing, notNow: { length: 5 } } })
        expect(single.status).toBe('rejected')
    })

    test('with those left when the server is lost once it has taken some of them', async () => {
        const handler = await start({ delayMs: 20 })
        const [{ taken, isAway, notNow }] = await Promise.all([
            handler.sendBulkMail(mailsTo('mine', 30)),
            waitUntil(() => server.taken.length > 4).then(() => server.stop()),
        ])

        expect(server.taken.length).toBeLessThan(30)
        expect(taken + notNow.length).toBe(30)
        expect(isAway).toBe(false)
    })

    test('with how many it refused for good, each tried once', async () => {
        const handler = await start({
            refusal: address => (address === 'mine1@example.com' ? '550 no such address' : undefined),
        })

        expect(await handler.sendBulkMail(mailsTo('mine', 5))).toMatchObject({ taken: 4, refused: 1, notNow: [] })
        expect(await handler.sendBulkMail([mailsTo('mine', 2)[1]])).toMatchObject({ taken: 0, refused: 1, notNow: [] })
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

    test('and a single mail is taken though every connection of those sent to many is held', async () => {
        const handler = await start({ isSilent: (stage, address) => stage === 'RCPT' && address.startsWith('other') })
        await waitForSilenceAtMost({ step: 1000 })
        const others = handler.sendBulkMail(mailsTo('other', MAX_CONNECTIONS.bulk))
        await waitUntil(() => server.tried.length === MAX_CONNECTIONS.bulk)
        const isDone = jest.fn()
        void others.then(isDone)

        await handler.sendSingleMail(mailsTo('single', 1)[0])

        expect(isDone).not.toHaveBeenCalled()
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
        expect(answer).toMatchObject({ taken: 5, refused: 0, notNow: [] })
    })

    test('are tried again when it had too many connections', async () => {
        const handler = await start({ delayMs: 5, maxConnections: 1 })
        const answer = await handler.sendBulkMail(mailsTo('mine', 10))

        expect(server.taken.toSorted()).toEqual(mailsTo('mine', 10).map(mail => mail.to))
        expect(answer).toMatchObject({ taken: 10, refused: 0, notNow: [] })
    })

    test('are given to the caller when it never takes them', async () => {
        const handler = await start({
            refusal: address => (address === 'mine1@example.com' ? '451 try again later' : undefined),
        })
        const mails = mailsTo('mine', 5)

        expect(await handler.sendBulkMail(mails)).toMatchObject({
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
        expect(answer).toMatchObject({ taken: 40, refused: 0, notNow: [] })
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

        expect(answer).toMatchObject({ taken: 45, refused: 0, notNow: [] })
        // Of 10, 20 and the last 10.
        expect(rounds).toHaveLength(3)
    })

    test('are tried in small rounds again once it does not take them all', async () => {
        let times = 0
        // The first round of 10 is taken, and all but one of the next, of 20.
        const handler = await start({
            refusal: () => ((++times > 5 && times <= 45) || times === 56 ? '451 too many' : undefined),
        })
        const waits = jest.spyOn(global, 'setTimeout')
        await handler.sendBulkMail(mailsTo('mine', 45))
        const rounds = waits.mock.calls.filter(([, ms]) => ms === roundWaitMs)
        waits.mockRestore()

        // Of 10, 20, 10 and the last one.
        expect(rounds).toHaveLength(4)
        expect(server.taken).toHaveLength(45)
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

test('those left are given with the ones tried the fewest times first, so that each has its turn', async () => {
    let times = 0
    const handler = await start({ refusal: () => (++times > 5 ? '451 too many' : undefined) })
    const { notNow } = await handler.sendBulkMail(mailsTo('mine', 45))
    const left = addressesOf(notNow)

    const [neverAgain, ...rounds] = [0, 10, 20, 30].map(from => left.slice(from, from + 10).toSorted())
    expect(neverAgain.map(address => server.tried.filter(tried => tried === address).length)).toEqual(Array(10).fill(1))
    expect(rounds).toEqual([45, 55, 65].map(from => server.tried.slice(from, from + 10).toSorted()))
})

test('those not begun come before those the server would not take, for the next call', async () => {
    const handler = await start({ refusal: () => '451 try again later' })
    passTimeOnceTried(4)
    const { notNow } = await handler.sendBulkMail(mailsTo('mine', 10))
    const left = addressesOf(notNow)

    const { length } = server.tried
    expect(length).toBeLessThan(10)
    expect(left.slice(0, -length)).toEqual(mailsTo('mine', 10).slice(length).map(({ to }) => to))
    expect(left.slice(-length).toSorted()).toEqual(server.tried.toSorted())
})

test('those refused for good are one line in the log, with the first ten answers', async () => {
    const handler = await start({
        refusal: address => (address.startsWith('no') ? '550 no such address' : undefined),
    })
    const { default: logger } = await import('@/lib/logger')
    const errors = jest.spyOn(logger, 'error')
    await handler.sendBulkMail([...mailsTo('no', 12), ...mailsTo('mine', 1)])

    expect(errors.mock.calls).toEqual([[
        'The mail server refused 12 of 13 mails for good',
        { errors: Array(10).fill(expect.objectContaining({ responseCode: 550 })) },
    ]])
})

describe('of a mail server that closes the connection before its greeting', () => {
    test.each([
        { closed: 5, isTaken: true },
        { closed: 6, isTaken: false },
    ])('$closed times, a mail is taken: $isTaken', async ({ closed, isTaken }) => {
        let connections = 0
        const handler = await start({ isLostAt: stage => stage === 'GREETING' && ++connections <= closed })

        expect(await handler.sendBulkMail(mailsTo('mine', 1)))
            .toMatchObject({ taken: isTaken ? 1 : 0, lost: 0, isAway: !isTaken })
        expect(connections).toBe(6)
        expect(server.taken).toHaveLength(isTaken ? 1 : 0)
    })
})

describe('of a mail server that goes silent', () => {
    test.each([
        'GREETING', 'EHLO', 'MAIL', 'RCPT', 'DATA', 'MESSAGE',
    ])('at %s, a mail is lost after a while', async silentAt => {
        const handler = await start({ isSilent: stage => stage === silentAt })
        await waitForSilenceAtMost({ greeting: 50, step: 50, answerToMail: 50 })

        await expect(handler.sendSingleMail(mailsTo('mine', 1)[0])).rejects.toMatchObject({ code: 'ETIMEDOUT' })
    })

    test('the answer to a whole mail is waited for longer than any other', async () => {
        const handler = await start({
            delayMs: 1500,
            isSilent: (stage, address) => stage === 'RCPT' && address === 'mine1@example.com',
        })
        await waitForSilenceAtMost({ step: 1000 })
        const [slow, silent] = mailsTo('mine', 2)

        await handler.sendSingleMail(slow)
        await expect(handler.sendSingleMail(silent)).rejects.toMatchObject({ code: 'ETIMEDOUT' })
    })

    test('not each of many mails waits out the silence', async () => {
        const handler = await start({ isSilent: stage => stage === 'RCPT' })
        await waitForSilenceAtMost({ step: 50 })

        expect(await handler.sendBulkMail(mailsTo('mine', 100))).toMatchObject({
            taken: 0, isAway: true, notNow: { length: 100 }, reason: { code: 'ETIMEDOUT' },
        })
        expect(server.tried.length).toBeLessThan(2 * MAX_CONNECTIONS.bulk)
    })

    test.each([
        { stage: 'RCPT', lost: 0 },
        { stage: 'MESSAGE', lost: 1 },
    ])('at $stage for one address alone, the others are taken', async ({ stage: silentAt, lost }) => {
        const handler = await start({
            isSilent: (stage, address) => stage === silentAt && address === 'mine1@example.com',
        })
        // Longer than a connection that is not silent waits on a busy machine.
        await waitForSilenceAtMost({ step: 1500, answerToMail: 1500 })
        const mails = mailsTo('mine', 40)

        expect(await handler.sendBulkMail(mails)).toMatchObject({ taken: 39, lost, isAway: false, notNow: [mails[1]] })
        expect(server.taken).toHaveLength(39)
    })

    test('one that is only slow takes them all', async () => {
        const handler = await start({ delayMs: 250 })
        await waitForSilenceAtMost({ step: 1500, answerToMail: 1500 })

        expect(await handler.sendBulkMail(mailsTo('mine', 16))).toMatchObject({ taken: 16, refused: 0, notNow: [] })
    })
})

test('no more mails are sent on a connection than the server takes there', async () => {
    const handler = await start({ maxMessages: 10 })
    await Promise.all(mailsTo('mine', 25).map(mail => handler.sendSingleMail(mail)))

    expect(server.taken).toHaveLength(25)
})

describe('the mail server is not given more a second than it takes', () => {
    test('of mails', async () => {
        const handler = await start({}, { isPaced: true })
        const begunAt = performance.now()

        expect(await handler.sendBulkMail(mailsTo('mine', 11))).toMatchObject({ taken: 11 })
        // The last waits until a second has passed. Without a limit, two connections take them all in 600 ms.
        expect(performance.now() - begunAt).toBeGreaterThan(900)
    })

    test('of connections, though each mail refused needs a new one', async () => {
        const handler = await start({ refusal: () => '550 no such address' }, { isPaced: true })
        const begunAt = performance.now()

        const [{ refused }] = await Promise.all([
            handler.sendBulkMail(mailsTo('mine', 3)),
            expect(handler.sendSingleMail(mailsTo('single', 1)[0])).rejects.toThrow('no such address'),
        ])
        expect(refused).toBe(3)
        // Four connections, 600 ms between each and the next.
        expect(performance.now() - begunAt).toBeGreaterThan(1700)
    })

    test('and closing while a mail waits for its connection to be opened leaves no mail unanswered', async () => {
        const handler = await start({}, { isPaced: true })
        const answers = Promise.allSettled(mailsTo('mine', 3).map(mail => handler.sendSingleMail(mail)))
        await waitUntil(() => server.taken.length > 0)

        await handler.close()

        const taken = (await answers).filter(({ status }) => status === 'fulfilled')
        expect(server.taken).toHaveLength(taken.length)
        await waitUntil(() => server.countConnections() === 0)
    })
})

test('all of many mails are tried though the server is lost at every other of them', async () => {
    const handler = await start({ isLostAt: (stage, address) => stage === 'RCPT' && /[13579]@/.test(address) })

    expect(await handler.sendBulkMail(mailsTo('mine', 4 * MAX_CONNECTIONS.bulk))).toMatchObject({
        taken: 2 * MAX_CONNECTIONS.bulk, notNow: { length: 2 * MAX_CONNECTIONS.bulk },
    })
    expect(server.tried).toHaveLength(4 * MAX_CONNECTIONS.bulk)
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

test('closing lets go of an idle connection at once, and of one with a mail in hand once that is taken', async () => {
    const handler = await start({ delayMs: 200 })
    await handler.sendSingleMail(mailsTo('idle', 1)[0])
    const underWay = handler.sendBulkMail(mailsTo('mine', 1))
    await waitUntil(() => server.tried.length === 2)

    await handler.close()

    await waitUntil(() => server.countConnections() === 1)
    expect(server.taken).toEqual(['idle0@example.com'])
    expect(await underWay).toMatchObject({ taken: 1, refused: 0, notNow: [] })
    await waitUntil(() => server.countConnections() === 0)
})

test('closing makes no connections when no mail was sent', async () => {
    const handler = await start({})
    await handler.close()

    expect(sending.transports).not.toHaveBeenCalled()
})

/** Moves the clock past the time a call goes on beginning mails, once the server has been asked to take so many. */
function passTimeOnceTried(count: number) {
    const realNow = Date.now
    jest.spyOn(Date, 'now').mockImplementation(() => realNow() + (server.tried.length < count ? 0 : bulkMailRetry.maxMs))
}

async function waitForSilenceAtMost(limits: { greeting?: number, step?: number, answerToMail?: number }) {
    const { mailTimeouts } = await import('@/services/mail/send/constants')
    Object.assign(mailTimeouts, limits)
}

function addressesOf(mails: { to?: unknown }[]) {
    return mails.flatMap(({ to }) => (typeof to === 'string' ? [to] : []))
}

function mailsTo(name: string, count: number) {
    return Array.from({ length: count }, (_, index) => ({
        from: 'noreply@omega.ntnu.no',
        to: `${name}${index}@example.com`,
        subject: 'Hei',
        html: '<p>Hei</p>',
    }))
}
