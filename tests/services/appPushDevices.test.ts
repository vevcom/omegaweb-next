import { fakeApns, fakeFcm, forgetPushKeys, unregistered } from 'tests/lib/appPush/fakePushServices'
import { testDomainConfig } from 'tests/testDomains'
import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { prisma } from '@/prisma-pn-client-instance'
import { appPushDeviceOperations } from '@/services/notifications/appPushDevice/operations'
import { maxAppPushDevicesPerUser } from '@/services/notifications/appPushDevice/constants'
import { notificationMethodOperations } from '@/services/notifications/methods/operations'
import { userPrivateSelection } from '@/services/users/constants'
import logger from '@/lib/logger'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { AppPlatform } from '@/prisma-generated-pn-types'

const closing: (() => unknown)[] = []
let kari: number
let ola: number

beforeEach(async () => {
    [kari, ola] = await Promise.all(['test-push-kari', 'test-push-ola'].map(createUser))
    configureApp('ABCDE12345')
})
afterEach(async () => {
    await Promise.all(closing.splice(0).map(close => close()))
    forgetPushKeys()
    DomainContext.configure(testDomainConfig)
    await prisma.notification.deleteMany({ where: { title: { startsWith: 'test-' } } })
    await prisma.user.deleteMany({ where: { username: { startsWith: 'test-push-' } } })
})

describe('the phones a user gets push notifications on', () => {
    test('a phone moves to the user who turned them on last', async () => {
        await saveDevice(kari, 'phone')
        await saveDevice(ola, 'phone')
        expect(await tokensOf(kari)).toEqual([])
        expect(await tokensOf(ola)).toEqual(['phone'])
    })

    test('the ones saved last are kept', async () => {
        for (let index = 0; index <= maxAppPushDevicesPerUser; index++) await saveDevice(kari, `phone-${index}`)
        const tokens = await tokensOf(kari)
        expect(tokens).toHaveLength(maxAppPushDevicesPerUser)
        expect(tokens).not.toContain('phone-0')
    })

    test('nobody saves or removes one for another user', async () => {
        await saveDevice(kari, 'phone')
        const session = await sessionOf(ola)
        await expect(appPushDeviceOperations.create({
            session, params: { userId: kari }, data: { site: 'OMEGAWEB', platform: 'IOS', token: 'other' },
        })).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        await expect(appPushDeviceOperations.destroy({ session, params: { token: 'phone' } }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        expect(await tokensOf(kari)).toEqual(['phone'])

        await appPushDeviceOperations.destroy({ session: await sessionOf(kari), params: { token: 'phone' } })
        expect(await tokensOf(kari)).toEqual([])
    })
})

describe('a notification with push', () => {
    test('goes to the phones of those who chose it, and a phone the app is gone from is forgotten', async () => {
        const apns = await apnsAnswering(token => ({ status: token === 'dead' ? 410 : 200 }))
        const fcm = fcmAnswering(token => (token === 'gone' ? unregistered : { status: 200 }))
        await Promise.all([
            saveDevice(kari, 'a1'), saveDevice(kari, 'dead'),
            saveDevice(kari, 'b2', 'ANDROID'), saveDevice(kari, 'gone', 'ANDROID'),
            saveDevice(ola, 'c3'),
        ])
        await choosePush(kari)

        expect(await dispatch()).toEqual({ pushed: 2, gone: 2 })
        expect(apns.pushes.map(({ headers }) => headers[':path']).sort()).toEqual(['/3/device/a1', '/3/device/dead'])
        expect(apns.pushes[0].body).toMatchObject({ aps: { alert: { title: 'test-Hei Test', body: 'Til test-push-kari' } } })
        expect(fcm.pushes.map(({ message }) => message.token).sort()).toEqual(['b2', 'gone'])
        expect((await tokensOf(kari)).sort()).toEqual(['a1', 'b2'])
    })

    test('reaches the phones of one platform when the other\'s key is refused', async () => {
        await apnsAnswering(() => ({ status: 403, body: { reason: 'InvalidProviderToken' } }))
        fcmAnswering(() => ({ status: 200 }))
        await Promise.all([saveDevice(kari, 'a1'), saveDevice(kari, 'b2', 'ANDROID')])
        await choosePush(kari)

        expect(await dispatch()).toEqual({ pushed: 1, gone: 0 })
        expect(await tokensOf(kari)).toHaveLength(2)
    })

    test('says in the log what is wrong with a key, and not what the key is', async () => {
        await apnsAnswering(() => ({ status: 200 }))
        process.env.APNS_KEY = 'hemmelig'
        // A team no push has been signed for yet, since a signature is used again.
        configureApp('ZYXWV98765')
        const warned = jest.spyOn(logger, 'warn').mockReturnValue(logger)
        await saveDevice(kari, 'a1')
        await choosePush(kari)

        expect(await dispatch()).toEqual({ pushed: 0, gone: 0 })
        expect(warned).toHaveBeenCalledWith(expect.stringContaining('must be the base64 encoding of a PEM key'))
        expect(warned).not.toHaveBeenCalledWith(expect.stringContaining('hemmelig'))
        warned.mockRestore()
    })

    test('leaves out the phones of a platform the server has no key for, and of a site that ships as no app', async () => {
        const apns = await apnsAnswering(() => ({ status: 200 }))
        await saveDevice(kari, 'b2', 'ANDROID')
        await appPushDeviceOperations.create.internalCall({
            params: { userId: kari }, data: { site: 'CAREERS', platform: 'IOS', token: 'a1' },
        })
        await choosePush(kari)

        expect(await dispatch()).toEqual({ pushed: 0, gone: 0 })
        expect(apns.pushes).toEqual([])
    })
})

function configureApp(appleTeamId: string) {
    DomainContext.configure(DomainConfig.parse({
        'omega.ntnu.no': { site: 'OMEGAWEB', main: true, app: { id: 'no.example.omega', appleTeamId } },
    }))
}

async function sessionOf(userId: number) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: userPrivateSelection })
    return testSession({ user })
}

function saveDevice(userId: number, token: string, platform: AppPlatform = 'IOS') {
    return appPushDeviceOperations.create.internalCall({ params: { userId }, data: { site: 'OMEGAWEB', platform, token } })
}

async function tokensOf(userId: number) {
    const devices = await prisma.appPushDevice.findMany({ where: { userId }, select: { token: true } })
    return devices.map(({ token }) => token)
}

async function dispatch() {
    const { id } = await prisma.notification.create({
        data: { channelId: await rootChannelId(), title: 'test-Hei %n', message: 'Til %u' },
    })
    return await notificationMethodOperations.dispatchPush.internalCall({ params: { notificationId: id } })
}

async function choosePush(userId: number) {
    await prisma.notificationSubscription.create({
        data: {
            user: { connect: { id: userId } },
            channel: { connect: { id: await rootChannelId() } },
            methods: { create: { push: true } },
        },
    })
}

async function rootChannelId() {
    return (await prisma.notificationChannel.findUniqueOrThrow({ where: { special: 'ROOT' }, select: { id: true } })).id
}

async function createUser(username: string) {
    const { id } = await prisma.user.create({
        data: {
            username,
            email: `${username}@test.test`,
            firstname: 'Test',
            lastname: 'Testesen',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })
    return id
}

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
