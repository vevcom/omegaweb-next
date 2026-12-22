'use client'
import { UpdateShopSubmitter } from '@/app/(omegaweb)/shop/ShopSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ExtendedShop } from '@/services/shop/shop/types'

export default function UpdateShopForm({ shop }: {
    shop: Pick<ExtendedShop, 'id' | 'name' | 'description' | 'visibility'>,
}) {
    return <Form.Form
        submitter={Submitter.bind(UpdateShopSubmitter, {
            params: { shopId: shop.id },
            authorizerData: { visibility: shop.visibility },
        })}
        defaultValues={{ name: shop.name, description: shop.description ?? '' }}
        submitText="Oppdater butikk"
        refreshOnSuccess
        closePopUpOnSuccess="shopSettings"
    />
}
