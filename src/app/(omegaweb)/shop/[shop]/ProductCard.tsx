'use client'

import { EditProductForShopForm } from './EditProductForShopForm'
import Button from '@/components/UI/Button'
import CmsImage from '@/cms/CmsImage/CmsImage'
import PopUp from '@/components/PopUp/PopUp'
import { displayAmount } from '@/lib/currency/convert'
import { Form } from '@/components/Form/Form'
import { productClientCapabilities } from '@/capabilities/shop/product/clientCapabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { UpdateShopProductSubmitter } from '@/app/(omegaweb)/shop/ShopSubmitters'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faMinus, faPencil, faPlus } from '@fortawesome/free-solid-svg-icons'
import type { ExtendedShop, ShopPageProduct } from '@/services/shop/shop/types'

type PropTypes = {
    shop: Pick<ExtendedShop, 'id' | 'visibility'>,
    product: ShopPageProduct,
    quantity: number,
    onAdd: () => void,
    onRemove: () => void,
}

const stepButtonClassName = 'grid place-items-center size-9 rounded-full border-none cursor-pointer '
    + 'bg-base-300 text-base-content transition-colors duration-200 hover:bg-primary hover:text-primary-content '
    + '[&_svg]:text-inherit'

/** One product on the shop's shelf: its photo, what it costs, and how many are in the cart. */
export default function ProductCard({ shop, product, quantity, onAdd, onRemove }: PropTypes) {
    const imageAuthorizerData = {
        visibility: shop.visibility,
        soldElsewhere: product.soldElsewhere,
        ...noImagePicked,
    }

    return (
        <article className={`
            group/card relative flex flex-col overflow-hidden rounded-round bg-base-200
            ${product.active ? '' : 'opacity-60'}
        `}>
            <div className="relative aspect-square overflow-hidden bg-base-300">
                <CmsImage
                    cmsImage={product.image}
                    width={400}
                    alt={product.name}
                    capability={ClientCapabilities.bind(
                        ClientCapabilities.under(productClientCapabilities, 'updateCmsImage'),
                        {
                            implementationParams: { productId: product.id },
                            authorizerData: imageAuthorizerData,
                        },
                    )}
                    className="
                        block! size-full
                        [&_div]:size-full
                        [&_img]:size-full [&_img]:object-cover [&_img]:transition-[scale] [&_img]:duration-500
                        group-hover/card:[&_img]:scale-105
                    "
                />
                {!product.active && (
                    <span className="absolute top-2 left-2 z-1 rounded-full bg-base-100/90 px-3 py-1 text-s font-medium">
                        Ikke i salg
                    </span>
                )}
                {quantity > 0 && (
                    <span className="
                        absolute top-2 right-2 z-1 grid place-items-center min-w-8 h-8 px-2 rounded-full bg-primary
                        text-primary-content text-s font-bold
                    ">
                        {quantity}
                    </span>
                )}
            </div>

            <div className="flex flex-1 flex-col gap-1 p-4">
                <div className="flex items-start justify-between gap-2">
                    <h3 className="m-0 text-m font-bold leading-tight wrap-anywhere">{product.name}</h3>
                    <Form.Allowed
                        submitter={Submitter.bind(UpdateShopProductSubmitter, {
                            authorizerData: { visibility: shop.visibility },
                        })}
                    >
                        <PopUp
                            popUpKey={`editProductForShop-${product.id}`}
                            showButtonContent={<FontAwesomeIcon icon={faPencil} />}
                            showButtonClass="
                                shrink-0 grid place-items-center size-8 p-2 rounded-full border-none bg-transparent
                                cursor-pointer text-base-content/80
                                hover:text-primary
                                [&_svg]:text-inherit
                            "
                        >
                            <EditProductForShopForm
                                shop={shop}
                                product={product}
                                closePopUpOnSuccess={`editProductForShop-${product.id}`}
                            />
                        </PopUp>
                    </Form.Allowed>
                </div>
                {product.description && (
                    <p className="m-0 text-s text-base-content/80 line-clamp-2">{product.description}</p>
                )}

                <div className="mt-auto flex flex-col gap-3 pt-3">
                    <span className="text-l font-bold tabular-nums">{displayAmount(product.price)}</span>
                    {product.active && (
                        quantity === 0 ? (
                            <Button
                                type="button"
                                className="
                                    m-0! flex w-full items-center justify-center gap-2 h-9 py-0! px-4! rounded-full!
                                    text-s!
                                    [&_svg]:text-inherit
                                "
                                onClick={onAdd}
                            >
                                <FontAwesomeIcon icon={faPlus} />
                                Legg til
                            </Button>
                        ) : (
                            <div className="flex items-center justify-between">
                                <button
                                    type="button"
                                    className={stepButtonClassName}
                                    onClick={onRemove}
                                    aria-label={`Fjern én ${product.name}`}
                                >
                                    <FontAwesomeIcon icon={faMinus} />
                                </button>
                                <span className="min-w-6 text-center font-bold tabular-nums">{quantity}</span>
                                <button
                                    type="button"
                                    className={stepButtonClassName}
                                    onClick={onAdd}
                                    aria-label={`Legg til én ${product.name}`}
                                >
                                    <FontAwesomeIcon icon={faPlus} />
                                </button>
                            </div>
                        )
                    )}
                </div>
            </div>
        </article>
    )
}
