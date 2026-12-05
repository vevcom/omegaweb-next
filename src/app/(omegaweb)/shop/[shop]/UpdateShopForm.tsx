'use client'
import { UpdateShopSubmitter } from '@/app/(omegaweb)/shop/ShopFormSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import type { ExtendedShop } from '@/services/shop/shop/types'

export default function UpdateShopForm({ shop }: {
    shop: Pick<ExtendedShop, 'id' | 'name' | 'description' | 'visibility'>,
}) {
    return <Form.Form
        submitter={UpdateShopSubmitter}
        params={{ shopId: shop.id }}
        authorizerData={{ visibility: shop.visibility }}
        defaultValues={{ name: shop.name, description: shop.description ?? '' }}
        submitText="Oppdater butikk"
        refreshOnSuccess
        closePopUpOnSuccess="shopSettings"
    />
}
