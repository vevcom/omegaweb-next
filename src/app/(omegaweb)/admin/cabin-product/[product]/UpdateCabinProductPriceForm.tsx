import { UpdateCabinProductPriceSubmitter } from '@/app/(omegaweb)/admin/cabin-product/CabinProductSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { amountInKroner } from '@/lib/currency/convert'
import type { BookingType, CabinProductPrice } from '@/prisma-generated-pn-types'

export function UpdateCabinProductPriceForm({ price, productType, popUpKey }: {
    price: CabinProductPrice,
    productType: BookingType,
    popUpKey: string,
}) {
    return <Form.Form
        submitter={Submitter.bind(UpdateCabinProductPriceSubmitter, { params: { cabinProductPriceId: price.id } })}
        props={{ productType }}
        defaultValues={{
            description: price.description,
            price: amountInKroner(price.price),
            cronInterval: price.cronInterval,
            memberShare: price.memberShare,
        }}
        submitText="Endre pris"
        refreshOnSuccess
        closePopUpOnSuccess={popUpKey}
    />
}
