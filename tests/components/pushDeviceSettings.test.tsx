import { mountedInFakeDocument } from 'tests/fakeDocument'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { AppPlatform } from '@/prisma-generated-pn-types'

const TURN_ON = 'Skru på push-varsler'
const TURN_OFF = 'Skru av på denne enheten'
const IS_ON = 'Push-varsler er på for denne enheten'

type Listener = (event: { value?: string, error?: string }) => void
const listeners = new Map<string, Listener[]>()
/** What the phone said while the page did not listen, which Android hands to the first that does. */
const retained = new Map<string, Parameters<Listener>[0]>()
const plugins = new Set<string>()
const mockCreate = jest.fn<(params: unknown, args: unknown) => Promise<unknown>>()
const mockDestroy = jest.fn<(params: unknown) => Promise<unknown>>()
const mockRequestPermissions = jest.fn<() => Promise<{ receive: string }>>()
const mockUnregister = jest.fn<() => Promise<void>>()
let mockPlatform = 'ios'
let mockReceive = 'prompt'
/** What the phone answers when the app asks for a token. */
let registration: [event: string, answer: { value?: string, error?: string }]

// The code under test is imported after the mocks, since an import at the top is run before them.
jest.mock('../../src/app/_capabilities/notifications/appPushDevice/actions', () => ({
    createAppPushDeviceAction: (params: unknown, args: unknown) => mockCreate(params, args),
    destroyAppPushDeviceAction: (params: unknown) => mockDestroy(params),
}))
jest.mock('../../src/app/_capabilities/notifications/browserPushSubscription/actions', () => ({}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => ({ hostSite: () => ({ name: 'OMEGAWEB' }) }),
}))
jest.mock('@capacitor/core', () => ({
    Capacitor: { isPluginAvailable: (name: string) => plugins.has(name), getPlatform: () => mockPlatform },
}))
jest.mock('@capacitor/push-notifications', () => ({
    PushNotifications: {
        checkPermissions: () => Promise.resolve({ receive: mockReceive }),
        requestPermissions: () => mockRequestPermissions(),
        addListener: (event: string, listener: Listener) => {
            listeners.set(event, [...listenersOf(event), listener])
            const missed = retained.get(event)
            retained.delete(event)
            if (missed) listener(missed)
            return Promise.resolve({
                remove: () => Promise.resolve(listeners.set(event, listenersOf(event).filter(other => other !== listener))),
            })
        },
        register: () => {
            say(...registration)
            return Promise.resolve()
        },
        unregister: () => mockUnregister(),
    },
}))
const loading = Promise.all([
    import('@/components/PushNotifications/PushDeviceSettings'),
    import('@/components/PushNotifications/appPushDevice'),
])
let PushDeviceSettings: Awaited<typeof loading>[0]['default']
let appPushDevice: Awaited<typeof loading>[1]
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    [{ default: PushDeviceSettings }, appPushDevice] = await loading
})
beforeEach(() => {
    listeners.clear()
    retained.clear()
    plugins.clear()
    plugins.add('PushNotifications')
    mockPlatform = 'ios'
    mockReceive = 'prompt'
    registration = ['registration', { value: 'token-1' }]
    mockCreate.mockReset().mockResolvedValue({ success: true })
    mockDestroy.mockReset().mockResolvedValue({ success: true })
    mockUnregister.mockReset().mockResolvedValue()
    mockRequestPermissions.mockReset().mockImplementation(() => {
        mockReceive = 'granted'
        return Promise.resolve({ receive: 'granted' })
    })
    Object.assign(globalThis, { localStorage: fakeStorage() })
})
afterEach(() => page.unmount())

describe('push notifications in a site\'s app', () => {
    test('are asked for by a press alone, saved for the user and the site, and turned off again', async () => {
        await open()
        expect(mockRequestPermissions).not.toHaveBeenCalled()
        expect(mockCreate).not.toHaveBeenCalled()

        await page.press(TURN_ON)
        expect(page.text()).toContain(IS_ON)
        expect(mockCreate).toHaveBeenCalledWith(
            { params: { userId: 1 } }, { data: { site: 'OMEGAWEB', platform: 'IOS', token: 'token-1' } }
        )
        expect(listenersOf('registration')).toEqual([])

        await page.press(TURN_OFF)
        expect(page.text()).toContain(TURN_ON)
        expect(mockDestroy).toHaveBeenCalledWith({ params: { token: 'token-1' } })
        expect(mockUnregister).toHaveBeenCalledTimes(1)
    })

    test('are saved again for whoever opens the page in an app that has them on', async () => {
        await open()
        await page.press(TURN_ON)
        await page.unmount()
        await open({ userId: 2 })
        expect(page.text()).toContain(IS_ON)
        expect(mockCreate).toHaveBeenLastCalledWith({ params: { userId: 2 } }, expect.anything())
    })

    test('stay off when the phone gives no token, and it is said', async () => {
        registration = ['registrationError', { error: 'no valid aps-environment entitlement' }]
        await open()
        await page.press(TURN_ON)
        expect(page.text()).toContain('Kunne ikke skru på push-varsler. Prøv igjen.')
        expect(mockCreate).not.toHaveBeenCalled()
    })

    test('stay off when the server refuses the token, which the phone then drops', async () => {
        mockCreate.mockResolvedValue({ success: false, errorCode: 'UNKNOWN ERROR', httpCode: 500 })
        await open()
        await page.press(TURN_ON)
        expect(page.text()).toContain('En ukjent feil har oppstått')
        expect(page.text()).toContain(TURN_ON)
        expect(mockUnregister).toHaveBeenCalledTimes(1)
    })

    test('say why they cannot be turned on', async () => {
        mockRequestPermissions.mockResolvedValue({ receive: 'denied' })
        await open()
        await page.press(TURN_ON)
        expect(page.text()).toContain('Du har blokkert varsler fra appen')
        await page.unmount()

        plugins.clear()
        await open()
        expect(page.text()).toContain('Denne utgaven av appen kan ikke få push-varsler')
        await page.unmount()

        mockPlatform = 'android'
        await open()
        expect(page.text()).toContain('Push-varsler er ikke satt opp på denne serveren ennå.')
    })

    test('get the new token when the phone has changed it since they were turned on', async () => {
        await open()
        await page.press(TURN_ON)
        mockCreate.mockClear()
        registration = ['registration', { value: 'token-2' }]

        await appPushDevice.keepAppPushTokenSaved('OMEGAWEB')
        expect(mockCreate.mock.calls).toEqual([
            [{ params: { userId: 1 } }, { data: { site: 'OMEGAWEB', platform: 'IOS', token: 'token-2' } }],
        ])
        await new Promise(resolve => setTimeout(resolve, 20))
        expect(mockDestroy.mock.calls).toEqual([[{ params: { token: 'token-1' } }]])
    })

    test('are not turned on by a token when they are off, and take no token from before they were turned off', async () => {
        await appPushDevice.keepAppPushTokenSaved('OMEGAWEB')
        await open()
        await page.press(TURN_ON)
        await page.press(TURN_OFF)
        mockCreate.mockClear()
        say('registration', { value: 'token-1' })
        expect(mockCreate).not.toHaveBeenCalled()

        registration = ['registration', { value: 'token-2' }]
        await page.press(TURN_ON)
        expect(mockCreate.mock.calls).toEqual([
            [{ params: { userId: 1 } }, { data: { site: 'OMEGAWEB', platform: 'IOS', token: 'token-2' } }],
        ])
    })

    test('are turned off by the new token when it is being saved at that moment', async () => {
        await appPushDevice.keepAppPushTokenSaved('OMEGAWEB')
        await open()
        await page.press(TURN_ON)
        mockCreate.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve({ success: true }), 20)))
        say('registration', { value: 'token-2' })
        await appPushDevice.removeAppPushDevice()
        expect(mockDestroy.mock.calls).toEqual([
            [{ params: { token: 'token-1' } }], [{ params: { token: 'token-2' } }],
        ])
    })

    test('are turned off when the logout comes while they are first turned on', async () => {
        await open()
        const saved = new Promise<void>(resolve => {
            mockCreate.mockImplementation(async () => {
                resolve()
                await new Promise(done => setTimeout(done, 20))
                return { success: true }
            })
        })
        const turningOn = appPushDevice.turnOnAppPush(1, 'OMEGAWEB')
        await saved
        await appPushDevice.removeAppPushDevice()
        await turningOn
        expect(mockDestroy.mock.calls).toEqual([[{ params: { token: 'token-1' } }]])
        expect(localStorage.getItem('appPushDevice')).toBeNull()
    })

    test('are not turned on when the logout comes while the phone asks for permission', async () => {
        await open()
        mockRequestPermissions.mockImplementation(async () => {
            await appPushDevice.removeAppPushDevice()
            return { receive: 'granted' }
        })
        expect(await appPushDevice.turnOnAppPush(1, 'OMEGAWEB')).toBe('off')
        expect(mockCreate).not.toHaveBeenCalled()
    })

    test('are not turned on by a token that comes after the logout', async () => {
        await open()
        registration = ['noAnswerYet', {}]
        const turningOn = appPushDevice.turnOnAppPush(1, 'OMEGAWEB')
        await new Promise(resolve => setTimeout(resolve, 20))
        await appPushDevice.removeAppPushDevice()
        say('registration', { value: 'token-1' })
        expect(await turningOn).toBe('off')
        expect(mockCreate).not.toHaveBeenCalled()
        expect(mockUnregister).toHaveBeenCalledTimes(1)
    })

    test('are not turned on again by a new token that comes while they are turned off', async () => {
        await appPushDevice.keepAppPushTokenSaved('OMEGAWEB')
        await open()
        await page.press(TURN_ON)
        mockCreate.mockClear()
        mockDestroy.mockImplementation(() => {
            say('registration', { value: 'token-2' })
            return Promise.resolve({ success: true })
        })
        await page.press(TURN_OFF)
        expect(mockCreate).not.toHaveBeenCalled()
    })

    test('are off on the phone also when the server is not reached', async () => {
        await open()
        await page.press(TURN_ON)
        mockDestroy.mockRejectedValue(new Error('Failed to fetch'))
        await page.press(TURN_OFF)
        expect(mockUnregister).toHaveBeenCalledTimes(1)
        expect(page.text()).toContain(TURN_ON)
    })
})

async function open({ userId = 1, appPlatforms = ['IOS'] }: { userId?: number, appPlatforms?: AppPlatform[] } = {}) {
    page = await mountedInFakeDocument(null)
    Object.assign(window, { Capacitor: {} })
    await page.render(<PushDeviceSettings userId={userId} vapidPublicKey={null} appPlatforms={appPlatforms} />)
    // The plugin is loaded by an import, which an act does not wait for.
    await new Promise(resolve => setTimeout(resolve, 20))
    await page.render(<PushDeviceSettings userId={userId} vapidPublicKey={null} appPlatforms={appPlatforms} />)
}

function listenersOf(event: string) {
    return listeners.get(event) ?? []
}

function say(event: string, answer: Parameters<Listener>[0]) {
    if (listenersOf(event).length === 0) retained.set(event, answer)
    listenersOf(event).forEach(listener => listener(answer))
}

function fakeStorage() {
    const items = new Map<string, string>()
    return {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => items.set(key, value),
        removeItem: (key: string) => items.delete(key),
    }
}
