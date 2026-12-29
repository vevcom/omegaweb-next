import { currencySymbol } from './config'

export function convertAmount(amount: string | number): number {
    if (typeof amount === 'string') {
        amount = amount.replace(',', '.')
    }

    return Math.round(Number(amount) * 100)
}

/** The number a field for an amount shows, which `convertAmount` turns back. */
export function amountInKroner(amount: number): number {
    return amount / 100
}

export function displayAmount(amount: number, short = true, withSign = false): string {
    const convertedAmount = amountInKroner(amount)
    const amountString = convertedAmount.toFixed(2)

    // For negative numbers '-' is already prefixed.
    const sign = withSign && convertedAmount > 0 ? '+' : ''

    if (short) return `${sign}${amountString}`

    return `${sign}${amountString} ${currencySymbol}`
}
