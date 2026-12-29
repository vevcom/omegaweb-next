import { userDataFieldSchemas } from '@/services/users/schemas'
import { texts } from '@/services/shop/texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { z } from 'zod'

export const purchaseDataFieldSchemas = z.object({
    shopId: z.coerce.number().int(),
    studentCard: userDataFieldSchemas.shape.studentCard,
    products: z.array(z.object({
        id: z.number().int(),
        quantity: z.number().int().min(1),
    }))
        .min(1, issueMessage(texts.mustPickProduct))
        .refine(
            products => new Set(products.map(product => product.id)).size === products.length,
            issueMessage(texts.productRepeated),
        ),
})

export const purchaseParamsFieldSchemas = z.object({
    userId: z.number(),
})

/** What a purchase gives: the balance it left, the buyer and each line at the unit price it was charged at. */
export const purchaseResultSchema = z.object({
    remainingBalance: z.number(),
    user: z.object({ id: z.number(), username: z.string(), firstname: z.string(), lastname: z.string() }),
    productList: z.array(z.object({ productId: z.number(), quantity: z.number(), price: z.number() })),
})
