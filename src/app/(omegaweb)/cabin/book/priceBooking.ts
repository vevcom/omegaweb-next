import {
    calculateCabinBookingPrice,
    calculateTotalCabinBookingPrice,
    noPriceFor,
} from '@/services/cabin/booking/cabinPriceCalculator'
import { createActionError } from '@/services/actionError'
import { ServiceError } from '@/services/error'
import type { ActionReturn } from '@/services/actionTypes'
import type { CabinPriceCalculatorReturnType } from '@/services/cabin/booking/cabinPriceCalculator'

export type BookingPrice = ActionReturn<{ rows: CabinPriceCalculatorReturnType[], total: number }>

/**
 * The price of what is chosen, 0 until the dates are, or why it has none, such as no bed chosen or a night
 * without a price.
 */
export function priceBooking({ startDate, endDate, ...chosen }: ChosenBooking): BookingPrice {
    if (chosen.products.length > 0 && chosen.products.every(({ quantity }) => quantity === 0)) {
        return createActionError('BAD PARAMETERS', 'Velg minst én seng.')
    }
    if (!startDate || !endDate) return { success: true, data: { rows: [], total: 0 } }

    try {
        // The page is given no product that is without a price in every period it shows.
        if (chosen.products.length === 0) throw noPriceFor(startDate)

        const rows = calculateCabinBookingPrice({ ...chosen, startDate, endDate })
        return { success: true, data: { rows, total: calculateTotalCabinBookingPrice(rows) } }
    } catch (error) {
        if (error instanceof ServiceError) return createActionError(error.errorCode, error.errors)
        throw error
    }
}

type Priced = Parameters<typeof calculateCabinBookingPrice>[0]
type ChosenBooking = Omit<Priced, 'startDate' | 'endDate'> & Partial<Pick<Priced, 'startDate' | 'endDate'>>
