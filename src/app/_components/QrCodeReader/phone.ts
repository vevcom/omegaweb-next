import type { ScanResult } from './scan'

/** What an app's scanner came back with. An app from before it had one, and a browser, have none. */
export type PhoneScan = { text: string } | 'CANCELLED' | 'NO_CAMERA' | 'FAILED' | 'NO_SCANNER'

/** The plugin's error codes that the reader tells apart, the same on both platforms. */
const failures = new Map<unknown, PhoneScan>([
    ['OS-PLUG-BARC-0006', 'CANCELLED'],
    ['OS-PLUG-BARC-0007', 'NO_CAMERA'],
])

/** Opens the phone's own scanner over the app and reads one QR code with it. */
export async function scanWithPhone(): Promise<PhoneScan> {
    if (!('Capacitor' in window)) return 'NO_SCANNER'
    try {
        const { Capacitor } = await import('@capacitor/core')
        if (!Capacitor.isPluginAvailable('CapacitorBarcodeScanner')) return 'NO_SCANNER'
        const { CapacitorBarcodeScanner, CapacitorBarcodeScannerTypeHint } = await import('@capacitor/barcode-scanner')
        const { ScanResult: text } = await CapacitorBarcodeScanner.scanBarcode({
            hint: CapacitorBarcodeScannerTypeHint.QR_CODE,
            scanInstructions: 'Hold QR-koden innenfor ruten',
            cancelButtonAccessibilityLabel: 'Avbryt',
            torchButtonOnAccessibilityLabel: 'Slå av lyset',
            torchButtonOffAccessibilityLabel: 'Slå på lyset',
        })
        return { text }
    } catch (error) {
        return failures.get(codeOf(error)) ?? 'FAILED'
    }
}

function codeOf(error: unknown): unknown {
    return typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined
}

/** In an app, buzzes in the phone's own way for something that went well, or that did not. */
export function buzz(success: boolean): void {
    if (!('Capacitor' in window)) return
    Promise.all([import('@capacitor/core'), import('@capacitor/haptics')])
        .then(([{ Capacitor }, { Haptics, NotificationType }]) => {
            if (!Capacitor.isPluginAvailable('Haptics')) return undefined
            return Haptics.notification({ type: success ? NotificationType.Success : NotificationType.Error })
        })
        .catch(() => {})
}

/**
 * The buzz of a camera feed, which reads a code again and again while it is held up: it buzzes once
 * for as long as the same code has the same outcome, and again when the code has been away a while.
 */
export function buzzOfFeed(): (code: string, result: ScanResult) => void {
    let last = { code: '', outcome: '', at: 0 }
    return (code, result) => {
        const read = { code, outcome: result.text, at: Date.now() }
        const isStillHeldUp = read.code === last.code && read.outcome === last.outcome && read.at - last.at < 3000
        last = read
        if (!isStillHeldUp) buzz(result.success)
    }
}
