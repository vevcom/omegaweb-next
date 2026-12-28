import type { Awaitable } from '@/lib/awaitable'

export type ScanResult = {
    success: boolean,
    text: string,
}

export type OnScan = (text: string, showWaiting: () => void) => Awaitable<ScanResult | null>

/** What the caller made of a read, where one that throws has failed. */
export function resultOfScan(onScan: OnScan, text: string, showWaiting: () => void): Promise<ScanResult | null> {
    return Promise.resolve()
        .then(() => onScan(text, showWaiting))
        .catch(() => ({ success: false, text: 'Noe gikk galt. Prøv igjen.' }))
}
