import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'

const plugins = new Set<string>()
const mockScanBarcode = jest.fn<() => Promise<{ ScanResult: string }>>()
const mockNotification = jest.fn<(options: { type: string }) => Promise<void>>()

// The code under test is imported after the mocks, since an import at the top is run before them.
jest.mock('@capacitor/core', () => ({
    Capacitor: { isPluginAvailable: (name: string) => plugins.has(name) },
}))
jest.mock('@capacitor/barcode-scanner', () => ({
    CapacitorBarcodeScanner: { scanBarcode: () => mockScanBarcode() },
    CapacitorBarcodeScannerTypeHint: { QR_CODE: 0 },
}))
jest.mock('@capacitor/haptics', () => ({
    Haptics: { notification: (options: { type: string }) => mockNotification(options) },
    NotificationType: { Success: 'SUCCESS', Error: 'ERROR' },
}))
const phone = import('@/components/QrCodeReader/phone')

beforeEach(() => {
    mockScanBarcode.mockReset()
    mockNotification.mockReset().mockResolvedValue()
    plugins.clear()
    plugins.add('CapacitorBarcodeScanner').add('Haptics')
    Object.assign(globalThis, { window: { Capacitor: {} } })
})
afterEach(() => {
    Reflect.deleteProperty(globalThis, 'window')
})

describe('the scanner of the phone', () => {
    test('gives the text of the code it read', async () => {
        mockScanBarcode.mockResolvedValue({ ScanResult: '/lockers/7' })
        expect(await scanned()).toEqual({ text: '/lockers/7' })
    })

    test.each([
        ['OS-PLUG-BARC-0006', 'CANCELLED'],
        ['OS-PLUG-BARC-0007', 'NO_CAMERA'],
        ['OS-PLUG-BARC-0004', 'FAILED'],
    ])('tells what error %s of the plugin means', async (code, outcome) => {
        mockScanBarcode.mockRejectedValue(Object.assign(new Error('No code read'), { code }))
        expect(await scanned()).toBe(outcome)
    })

    test('is missing from an app built before it had one, and from a browser', async () => {
        plugins.delete('CapacitorBarcodeScanner')
        expect(await scanned()).toBe('NO_SCANNER')

        plugins.add('CapacitorBarcodeScanner')
        Object.assign(globalThis, { window: {} })
        expect(await scanned()).toBe('NO_SCANNER')
        expect(mockScanBarcode).not.toHaveBeenCalled()
    })
})

describe('the buzz of the camera feed', () => {
    const expired = { success: false, text: 'Koden er utløpt' }

    beforeEach(() => {
        jest.useFakeTimers({ now: 1_000_000, doNotFake: ['setTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] })
    })
    afterEach(() => {
        jest.useRealTimers()
    })

    test('comes once while a code is held up, and again when it has been away', async () => {
        const buzz = (await phone).buzzOfFeed()
        for (let read = 0; read < 20; read++) {
            buzz('old code', expired)
            jest.setSystemTime(Date.now() + 250)
        }
        expect(await buzzes()).toEqual(['ERROR'])

        jest.setSystemTime(Date.now() + 5000)
        buzz('old code', expired)
        expect(await buzzes()).toEqual(['ERROR', 'ERROR'])
    })

    test('comes for another code, and for another outcome of the same one', async () => {
        const buzz = (await phone).buzzOfFeed()
        buzz('old code', expired)
        buzz('another old code', expired)
        buzz('another old code', { success: true, text: 'Registrert' })
        expect(await buzzes()).toEqual(['ERROR', 'ERROR', 'SUCCESS'])
    })

    test('is left out in a browser', async () => {
        Object.assign(globalThis, { window: {} })
        const buzz = (await phone).buzzOfFeed()
        buzz('old code', expired)
        expect(await buzzes()).toEqual([])
    })
})

async function scanned() {
    return (await phone).scanWithPhone()
}

/** The buzzes so far. No reader waits for one. */
async function buzzes() {
    await new Promise(resolve => setTimeout(resolve, 0))
    return mockNotification.mock.calls.map(([{ type }]) => type)
}
