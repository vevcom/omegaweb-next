'use client'

import ProductCard from './ProductCard'
import { usePickText } from '#pickText'
import { UpdateShopProductSubmitter } from '@/app/(omegaweb)/shop/ShopSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import Button from '@/components/UI/Button'
import { displayAmount } from '@/lib/currency/convert'
import { createPurchaseAction } from '@/capabilities/shop/purchase/actions'
import { retryKeys } from '@/lib/retryKey/retryKeys'
import { actionErrorText } from '@/services/actionError'
import { useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBasketShopping, faCircleCheck } from '@fortawesome/free-solid-svg-icons'
import type { ExtendedShop, ShopPageProduct } from '@/services/shop/shop/types'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'
import type { ReactNode } from 'react'

type CartLine = {
    product: ShopPageProduct,
    quantity: number,
}

type Receipt = {
    lines: CartLine[],
    remainingBalance: number,
}

/**
 * The shop's products as a shelf to buy from, with the cart beside it. Those who may edit the shop's
 * products also see the ones taken off sale, and get to edit each product in place.
 */
export default function ShopUI({ shop, userId, productImages, allowed }: {
    shop: ExtendedShop,
    /** The viewer, who is charged for what they buy. Null for a visitor, who cannot buy. */
    userId: number | null,
    /** Each product's photo by the product's id, rendered by the page. */
    productImages: Record<number, ReactNode>,
    allowed: AllowedCapabilitiesJsObject<'purchase'>,
}) {
    const pickText = usePickText()
    const products = shop.products.filter(product => product.active).sort(byName)
    const offSale = shop.products.filter(product => !product.active).sort(byName)
    const updateProduct = Submitter.bind(UpdateShopProductSubmitter, { authorizerData: { visibility: shop.visibility } })
    const [quantities, setQuantities] = useState<Record<number, number>>({})
    const [receipt, setReceipt] = useState<Receipt | null>(null)
    const [purchasing, setPurchasing] = useState(false)
    const purchaseUnderWay = useRef(false)
    const [retry] = useState(retryKeys)
    const [purchaseError, setPurchaseError] = useState<string | null>(null)

    const cart: CartLine[] = products
        .map(product => ({ product, quantity: quantities[product.id] ?? 0 }))
        .filter(line => line.quantity > 0)
    const itemCount = cart.reduce((count, line) => count + line.quantity, 0)
    const total = cart.reduce((sum, line) => sum + line.quantity * line.product.price, 0)

    const changeQuantity = (productId: number, change: number) => {
        // A successful purchase empties the cart, which would drop anything added while it ran.
        if (purchasing) return
        setReceipt(null)
        setQuantities(current => ({ ...current, [productId]: Math.max(0, (current[productId] ?? 0) + change) }))
    }

    const purchase = async (buyerId: number) => {
        // The button is disabled only once React has rendered, so a second press before then would buy again.
        if (purchaseUnderWay.current) return
        purchaseUnderWay.current = true
        setPurchasing(true)
        setPurchaseError(null)
        try {
            const params = { userId: buyerId }
            const data = {
                shopId: shop.id,
                products: cart.map(line => ({ id: line.product.id, quantity: line.quantity })),
            }
            const purchaseResult = await createPurchaseAction({ params }, { data, retryKey: retry.keyFor({ params, data }) })
            if (!purchaseResult.success) {
                setPurchaseError(actionErrorText(purchaseResult, pickText))
                return
            }

            // The purchase returns each line as id, quantity and the unit price it was charged at.
            const productsById = new Map(products.map(product => [product.id, product]))
            setReceipt({
                lines: purchaseResult.data.productList.flatMap(line => {
                    const product = productsById.get(line.productId)
                    return product ? [{ product: { ...product, price: line.price }, quantity: line.quantity }] : []
                }),
                remainingBalance: purchaseResult.data.remainingBalance,
            })
            retry.succeeded()
            // Emptied, so a second click does not buy the same cart again.
            setQuantities({})
        } catch {
            setPurchaseError(
                'Vi fikk ikke svar. Trykk «Kjøp» igjen uten å endre handlekurven eller laste siden på nytt, så trekkes '
                + 'du bare én gang. Har du lastet siden på nytt, sjekk saldoen din først.',
            )
        } finally {
            purchaseUnderWay.current = false
            setPurchasing(false)
        }
    }

    const cards = (shown: ShopPageProduct[]) => shown.map(product => (
        <ProductCard
            key={product.id}
            shop={shop}
            product={product}
            image={productImages[product.id]}
            quantity={quantities[product.id] ?? 0}
            onAdd={() => changeQuantity(product.id, 1)}
            onRemove={() => changeQuantity(product.id, -1)}
        />
    ))
    const empty = <div className="
        grid place-items-center gap-2 rounded-round bg-base-200 p-12 text-center text-base-content/80
    ">
        <FontAwesomeIcon icon={faBasketShopping} className="size-10! text-inherit" />
        <p className="m-0">Butikken har ingen varer ennå.</p>
    </div>

    return (
        <div className="
            grid items-start gap-6
            mobile:grid-cols-[minmax(0,1fr)_minmax(260px,320px)]
        ">
            {products.length === 0 ? (
                <Form.Allowed submitter={updateProduct} fallback={empty}>
                    {offSale.length === 0 ? empty : shelf(cards(offSale))}
                </Form.Allowed>
            ) : shelf(<>
                {cards(products)}
                <Form.Allowed submitter={updateProduct}>{cards(offSale)}</Form.Allowed>
            </>)}

            <aside className="
                sticky z-2 flex flex-col gap-4 rounded-round bg-base-200 p-5
                mobile:top-0
                max-mobile:bottom-0 max-mobile:max-h-[60dvh] max-mobile:overflow-y-auto
            ">
                {receipt ? (
                    <>
                        <div className="flex items-center gap-3 text-success">
                            <FontAwesomeIcon icon={faCircleCheck} className="size-7! text-inherit" />
                            <h2 className="m-0 text-l text-base-content">Takk for kjøpet!</h2>
                        </div>
                        <ul className="m-0 flex list-none flex-col gap-2 p-0">
                            {receipt.lines.map(line => (
                                <li key={line.product.id} className="flex justify-between gap-2 text-s">
                                    <span>{line.quantity} × {line.product.name}</span>
                                    <span className="tabular-nums">{displayAmount(line.quantity * line.product.price)}</span>
                                </li>
                            ))}
                        </ul>
                        <p className="m-0 flex justify-between border-t border-base-300 pt-3 text-s text-base-content/80">
                            <span>Gjenstående saldo</span>
                            <span className="tabular-nums">{displayAmount(receipt.remainingBalance, false)}</span>
                        </p>
                        <Button color="neutral" className="m-0!" onClick={() => setReceipt(null)}>Handle mer</Button>
                    </>
                ) : (
                    <>
                        <div className="flex items-center justify-between">
                            <h2 className="m-0 flex items-center gap-2 text-l">
                                <FontAwesomeIcon icon={faBasketShopping} className="size-5! text-inherit" />
                                Handlekurv
                            </h2>
                            {itemCount > 0 && (
                                <span className="text-s text-base-content/80">
                                    {itemCount} {itemCount === 1 ? 'vare' : 'varer'}
                                </span>
                            )}
                        </div>
                        {cart.length === 0 ? (
                            <p className="
                                m-0 text-s text-base-content/80
                                max-mobile:hidden
                            ">Legg til varer for å handle.</p>
                        ) : (
                            <ul className="
                                m-0 flex list-none flex-col gap-2 p-0
                                max-mobile:hidden
                            ">
                                {cart.map(line => (
                                    <li key={line.product.id} className="flex justify-between gap-2 text-s">
                                        <span className="wrap-anywhere">{line.quantity} × {line.product.name}</span>
                                        <span className="shrink-0 tabular-nums">
                                            {displayAmount(line.quantity * line.product.price)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <div className="flex items-baseline justify-between border-t border-base-300 pt-3">
                            <span className="font-medium">Totalt</span>
                            <span className="text-xl font-bold tabular-nums">{displayAmount(total)}</span>
                        </div>
                        {allowed.purchase.authorized && userId !== null ? (
                            <Button
                                className="m-0! w-full"
                                disabled={purchasing || cart.length === 0}
                                onClick={() => purchase(userId)}
                            >
                                {purchasing ? 'Kjøper...' : 'Kjøp'}
                            </Button>
                        ) : (
                            <p className="m-0 text-s text-base-content/80">
                                {userId === null ? 'Logg inn for å handle.' : 'Du har ikke tilgang til å handle her.'}
                            </p>
                        )}
                        {purchaseError && <p className="m-0 text-s text-error">{purchaseError}</p>}
                    </>
                )}
            </aside>
        </div>
    )
}

function shelf(shown: ReactNode) {
    return <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">{shown}</div>
}

function byName(first: ShopPageProduct, second: ShopPageProduct) {
    return first.name.localeCompare(second.name)
}
