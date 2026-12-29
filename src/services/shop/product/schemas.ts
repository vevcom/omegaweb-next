import { texts } from '@/services/shop/texts'
import { Zpn } from '@/lib/fields/zpn'
import { issueMessage } from '@/lib/fields/issueMessage'
import { convertAmount } from '@/lib/currency/convert'
import { z } from 'zod'

/** The barcode as stored: trimmed, and null when the form left it empty. */
function convertBarcode(barcode?: string | number) {
    if (typeof barcode === 'string' || typeof barcode === 'number') {
        const stringBarcode = String(barcode).trim()
        if (stringBarcode.length > 0) {
            return stringBarcode
        }
    }
    return null
}

const priceMessage = issueMessage(texts.priceTooLow)

/** Written in kroner, possibly with øre, and stored in øre. */
const price = Zpn.requiredNumber(
    z.number({ required_error: priceMessage })
        .finite()
        .min(1, priceMessage),
    priceMessage,
)
    .transform(amount => convertAmount(amount))

/**
 * The fields of a product, normalized as they are stored. Exported for the shop service, whose
 * operations create products and connect them to a shop, so both write the same product.
 */
export const productDataFieldSchemas = z.object({
    productId: z.number().int(),
    name: z.string().trim().min(3, issueMessage(texts.nameTooShort)).transform(name => name.toUpperCase()),
    description: z.string().trim(),
    barcode: z.string().or(z.number()).optional().transform(convertBarcode),
    // What a shop sells the product for when it is connected without a price of its own. Left empty, there is none.
    suggestedPrice: price.nullable().optional(),
    price,
    // A form leaves the price empty to take the suggested one.
    optionalPrice: price.nullish(),
    active: z.boolean(),
})

export const productParamsFieldSchemas = z.object({
    shopId: z.number(),
    productId: z.number(),
    barcode: z.string().min(1),
})
