'use client'
import { UpdateShopField, UpdateShopSubmitter } from '@/app/(omegaweb)/shop/shopSubmitters'
import type { ExtendedShop } from '@/services/shop/shop/types'

export default function UpdateShopForm({ shop }: {
    shop: Pick<ExtendedShop, 'id' | 'name' | 'description' | 'visibility'>,
}) {
    return <UpdateShopSubmitter
        params={{ shopId: shop.id }}
        authorizerData={{ visibility: shop.visibility }}
        defaultValues={{ name: shop.name, description: shop.description ?? '' }}
        submitText="Oppdater butikk"
        refreshOnSuccess
        closePopUpOnSuccess="shopSettings"
    >
        <UpdateShopField kind="string" name="name" label="Butikk" />
        <UpdateShopField kind="string" name="description" label="Beskrivelse" />
    </UpdateShopSubmitter>
}
