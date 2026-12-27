import CabinPriceCalculator from '@/app/(omegaweb)/cabin/book/CabinPriceCalculator'
import { priceBooking } from '@/app/(omegaweb)/cabin/book/priceBooking'
import { describe, expect, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CabinProductExtended } from '@/services/cabin/product/types'
import type { PricePeriod } from '@/prisma-generated-pn-types'

const date = (day: string) => new Date(`${day}T00:00:00Z`)

const spring: PricePeriod = { id: 1, validFrom: date('2026-01-01') }
const summer: PricePeriod = { id: 2, validFrom: date('2026-06-01') }

const pricedInSpring = bedProduct(1, 'Seng', spring, 200_00)
const pricedInSummer = bedProduct(2, 'Køyeseng', summer, 100_00)

describe('the price of the beds on the cabin\'s booking page', () => {
    test('is shown for the beds chosen, though a bed type chosen zero times has no price that day', () => {
        const { price, markup } = priced([2, 0])

        expect(price).toMatchObject({ success: true, data: { total: 2 * 200_00 } })
        expect(markup).toContain('Seng')
        expect(markup).not.toContain('Det finnes ingen pris')
    })

    test('is why there is none, when a bed type chosen has no price that day', () => {
        const { price, markup } = priced([1, 1])

        expect(price).toMatchObject({ success: false, errorCode: 'BAD PARAMETERS' })
        expect(markup).toContain('Det finnes ingen pris for 2026-03-02.')
        expect(markup).not.toContain('Total pris')
    })
})

function priced([beds, bunkBeds]: [number, number]) {
    const price = priceBooking({
        pricePeriods: [spring, summer],
        products: [{ product: pricedInSpring, quantity: beds }, { product: pricedInSummer, quantity: bunkBeds }],
        startDate: date('2026-03-02'),
        endDate: date('2026-03-03'),
        numberOfMembers: 0,
        numberOfNonMembers: 0,
    })
    return { price, markup: renderToStaticMarkup(<CabinPriceCalculator price={price} />) }
}

function bedProduct(id: number, name: string, pricePeriod: PricePeriod, price: number): CabinProductExtended {
    return {
        id,
        name,
        type: 'BED',
        amount: 10,
        createdAt: spring.validFrom,
        updatedAt: spring.validFrom,
        CabinProductPrice: [{
            id,
            description: '',
            cabinProductId: id,
            price,
            cronInterval: '* * *',
            memberShare: 0,
            pricePeriodId: pricePeriod.id,
            PricePeriod: pricePeriod,
        }],
    }
}
