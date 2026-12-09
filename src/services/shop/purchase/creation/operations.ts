import '@ow-server-only'
import { purchaseCreationContract } from './contract'
import { ServiceError } from '@/services/error'
import { defineSubOperation } from '@/services/serviceOperation'
import { userBasicSelection } from '@/services/users/constants'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'
import type { PurchaseMethod } from '@/prisma-generated-pn-types'

/** The purchase as its method makes it. */
export function purchaseCreation(method: PurchaseMethod) {
    return defineSubOperation(purchaseCreationContract.create, {
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const user = await prisma.user.findUniqueOrThrow({
                where: {
                    id: params.userId,
                },
                select: userBasicSelection,
            })

            const shop = await prisma.shop.findUniqueOrThrow({
                where: { id: data.shopId },
                select: { ledgerAccountId: true },
            })
            const shopAccountId = shop.ledgerAccountId
            if (!shopAccountId) {
                throw new ServiceError('SERVER ERROR', 'Denne butikken har ingen tilknyttet konto.')
            }

            // The unit prices the shop sells the products at. A product it does not sell, or has
            // taken off sale, is missing from the list, which the count check catches.
            const shopProducts = await prisma.shopProduct.findMany({
                where: {
                    shopId: data.shopId,
                    active: true,
                    productId: { in: data.products.map(product => product.id) },
                },
            })
            if (shopProducts.length !== data.products.length) {
                throw new ServiceError('BAD PARAMETERS', 'Noen av produktene selges ikke i denne butikken.')
            }

            const unitPrices = Object.fromEntries(
                shopProducts.map(shopProduct => [shopProduct.productId, shopProduct.price])
            )

            // Each line is charged at its unit price - the line total is price * quantity.
            const productList = data.products.map(product => ({
                productId: product.id,
                quantity: product.quantity,
                price: unitPrices[product.id] ?? 0,
            }))

            const totalPrice = productList.reduce((sum, product) => sum + product.price * product.quantity, 0)

            const buyerAccount = await ledgerAccountOperations.read({
                params: { userId: user.id },
                bypassAuth: true,
            })

            const purchase = await prisma.purchase.create({
                data: {
                    shop: {
                        connect: {
                            id: data.shopId,
                        },
                    },
                    method,
                    PurchaseProduct: {
                        createMany: {
                            data: productList,
                        },
                    },
                },
            })

            if (totalPrice !== 0) {
                // bypassAuth: who pays has already been decided by the authorizer of the implementation
                // (`create`: the session user, buying for themselves in a shop they can see;
                // `createOnBehalf`: the kiosk, charging a card whose owner may shop there). The generic
                // ledger-ownership check would reject the kiosk outright, as its API-key session owns
                // no account - the same precedent as ledgerTransactionOperations.advance's own bypass.
                // Throws if the transaction fails, e.g. on insufficient funds, which rolls the purchase back.
                await ledgerTransactionOperations.create({
                    params: {
                        purpose: 'SHOP_PURCHASE',
                        ledgerEntries: [
                            { ledgerAccountId: shopAccountId, funds: totalPrice },
                            { ledgerAccountId: buyerAccount.id, funds: -totalPrice },
                        ],
                        purchaseId: purchase.id,
                    },
                    prisma,
                    bypassAuth: true,
                })
            }

            const remainingBalance = await ledgerAccountOperations.calculateBalance({
                params: { ledgerAccountId: buyerAccount.id },
                bypassAuth: true,
            })

            return {
                remainingBalance: remainingBalance.amount,
                user,
                productList,
            }
        },
    })
}
