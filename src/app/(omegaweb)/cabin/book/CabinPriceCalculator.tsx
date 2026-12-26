import ActionErrorMessage from '@/components/ActionErrorMessage/ActionErrorMessage'
import SimpleTable from '@/app/_components/Table/SimpleTable'
import { displayAmount } from '@/lib/currency/convert'
import type { BookingPrice } from './priceBooking'

export default function CabinPriceCalculator({ price }: { price: BookingPrice }) {
    if (!price.success) return <p role="alert"><ActionErrorMessage failed={price} /></p>

    const tableBody: string[][] = []

    for (const priceRow of price.data.rows) {
        const description = priceRow.productPrice.description
        const displayName = priceRow.product.name + (description ? ` (${description})` : '')
        tableBody.push([
            displayName,
            displayAmount(priceRow.productPrice.price),
            priceRow.amount.toString(),
            displayAmount(priceRow.amount * priceRow.productPrice.price)
        ])
    }

    return <div>
        <SimpleTable
            header={['Produkt', 'Pris per natt', 'Antall', 'Total pris']}
            body={tableBody}
        />
        <p>Total pris {displayAmount(price.data.total)}</p>
    </div>
}
