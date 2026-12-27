import NumberInput from '@/app/_components/UI/NumberInput'
import type { CabinProductExtended } from '@/services/cabin/product/types'

/** The number chosen of each bed by the id of its product, and none of one that is not there. */
export type BedAmounts = Partial<Record<number, number>>

export default function SelectBedProducts({
    bedProducts,
    onChange,
    amounts,
}: {
    bedProducts: CabinProductExtended[],
    onChange: (amounts: BedAmounts) => void
    amounts: BedAmounts,
}) {
    return <>
        {bedProducts.map(product =>
            <NumberInput
                key={product.id}
                name={`product-${product.id}`}
                label={product.name}
                value={amounts[product.id] ?? 0}
                onChange={(e) => {
                    const value = Number(e.target.value)
                    if (Number.isInteger(value) && value >= 0 && value <= product.amount) {
                        onChange({ ...amounts, [product.id]: value })
                    }
                }}
            />
        )}
    </>
}
