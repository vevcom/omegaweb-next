import {
    applePublicKey,
    fakeApns,
    fakeFcm,
    forgetPushKeys,
    googlePublicKey,
    unregistered,
} from 'tests/lib/appPush/fakePushServices'
import { pushThroughApns } from '@/lib/appPush/apns'
import { pushThroughFcm } from '@/lib/appPush/fcm'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import { verify } from 'jsonwebtoken'

const push = {
    token: 'AB12',
    app: { id: 'no.example.omega', appleTeamId: 'ABCDE12345' },
    title: 'Hei',
    body: 'Det skjer noe',
    tag: 'notification-7',
    url: '/events/7',
}
const SENT = { status: 'fulfilled', value: 'SENT' }
const GONE = { status: 'fulfilled', value: 'GONE' }

const closing: (() => unknown)[] = []
afterEach(async () => {
    await Promise.all(closing.splice(0).map(close => close()))
    forgetPushKeys()
    jest.restoreAllMocks()
})

describe('Apple\'s push service', () => {
    test('gets a push for the site\'s app, signed by the team\'s key', async () => {
        const apns = await apnsAnswering(() => ({ status: 200 }))
        expect(await pushThroughApns([push])).toEqual([SENT])

        const [{ headers, body }] = apns.pushes
        expect(headers).toMatchObject({
            ':path': '/3/device/ab12',
            'apns-topic': 'no.example.omega',
            'apns-push-type': 'alert',
            'apns-collapse-id': 'notification-7',
        })
        expect(body).toEqual({
            aps: { alert: { title: 'Hei', body: 'Det skjer noe' }, sound: 'default' },
            url: '/events/7',
        })
        const signed = verify(String(headers.authorization).replace('bearer ', ''), applePublicKey, { complete: true })
        expect(signed.header).toMatchObject({ alg: 'ES256', kid: 'KEY1234567' })
        expect(signed.payload).toMatchObject({ iss: 'ABCDE12345' })
    })

    test('gets more than a batch over one connection, with one signature', async () => {
        const apns = await apnsAnswering(() => ({ status: 200 }))
        const results = await pushThroughApns(Array.from({ length: 120 }, (_, index) => ({ ...push, token: `a${index}` })))

        expect(results).toEqual(Array(120).fill(SENT))
        expect(apns.connections()).toBe(1)
        expect(new Set(apns.pushes.map(({ headers }) => headers.authorization)).size).toBe(1)
    })

    test('says which phones the app is gone from, and a refusal of our own making is none of them', async () => {
        await apnsAnswering(token => (
            token === 'dead'
                ? { status: 410, body: { reason: 'Unregistered' } }
                : { status: 400, body: { reason: 'BadDeviceToken' } }
        ))
        const [gone, refused] = await pushThroughApns([{ ...push, token: 'dead' }, push])
        const badToken = new Error('APNs answered 400 {"reason":"BadDeviceToken"}')
        expect(gone).toEqual(GONE)
        expect(refused).toMatchObject({ status: 'rejected', reason: badToken })
    })

    test('that never answers fails the push alone', async () => {
        const timeout = AbortSignal.timeout.bind(AbortSignal)
        jest.spyOn(AbortSignal, 'timeout').mockImplementation(() => timeout(300))
        await apnsAnswering(token => (token === 'ab12' ? null : { status: 200 }))
        const [silent, answered] = await pushThroughApns([push, { ...push, token: 'cd34' }])
        expect(silent.status).toBe('rejected')
        expect(answered).toEqual(SENT)
    })

    test('that is not reached is told as an error', async () => {
        const apns = await fakeApns(() => null)
        await apns.close()
        await expect(pushThroughApns([push])).rejects.toThrow('ECONNREFUSED')
    })
})

describe('Google\'s push service', () => {
    test('gets a push by the token it gave the service account', async () => {
        const fcm = fcmAnswering(() => ({ status: 200 }))
        expect(await pushThroughFcm([push, { ...push, url: null }])).toEqual([SENT, SENT])

        expect(verify(fcm.assertions[0], googlePublicKey)).toMatchObject({
            iss: 'push@omega-test.example',
            aud: 'https://google.example/token',
            scope: 'https://www.googleapis.com/auth/firebase.messaging',
        })
        expect(fcm.pushes[0]).toMatchObject({
            url: 'https://fcm.googleapis.com/v1/projects/omega-test/messages:send',
            authorization: 'Bearer granted',
            message: {
                token: 'AB12',
                notification: { title: 'Hei', body: 'Det skjer noe' },
                data: { url: '/events/7' },
                android: { notification: { tag: 'notification-7' } },
            },
        })
        expect(fcm.pushes[1].message.data).toEqual({})
    })

    test('says which phones the app is gone from, and a project that is not found is none of them', async () => {
        fcmAnswering(token => (token === 'dead' ? unregistered : { status: 404, body: { error: { status: 'NOT_FOUND' } } }))
        const [gone, refused] = await pushThroughFcm([{ ...push, token: 'dead' }, push])
        expect(gone).toEqual(GONE)
        expect(refused).toMatchObject({ status: 'rejected', reason: new Error('FCM answered 404 NOT_FOUND') })
    })

    test('is not asked with a service account that cannot be read, whose key the error leaves out', async () => {
        const fcm = fcmAnswering(() => ({ status: 200 }))
        process.env.FCM_SERVICE_ACCOUNT = Buffer.from('{"private_key": "hemmelig"').toString('base64')
        const failed = await pushThroughFcm([push]).catch((error: unknown) => String(error))
        expect(failed).toContain('FCM_SERVICE_ACCOUNT')
        expect(failed).not.toContain('hemmelig')
        expect(fcm.pushes).toEqual([])
    })
})

async function apnsAnswering(answerTo: Parameters<typeof fakeApns>[0]) {
    const apns = await fakeApns(answerTo)
    closing.push(apns.close)
    return apns
}

function fcmAnswering(answerTo: Parameters<typeof fakeFcm>[0]) {
    const fcm = fakeFcm(answerTo)
    closing.push(fcm.close)
    return fcm
}
