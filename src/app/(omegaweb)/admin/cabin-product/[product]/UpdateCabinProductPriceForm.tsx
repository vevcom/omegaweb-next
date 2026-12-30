import { CreateCabinProductPriceSubmitter } from '@/app/(omegaweb)/admin/cabin-product/CabinProductSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { BookingType, PricePeriod } from '@/prisma-generated-pn-types'


export function UpdateCabinProductPriceForm({
    productId,
    productType,
    pricePeriods,
}: {
    productId: number
    productType: BookingType,
    pricePeriods: PricePeriod[],
}) {
    if (pricePeriods.length === 0) {
        return <p>Det er ingen prisperioder som ikke er sluppet enda. Lag en ny prisperiode før du oppdaterer prisene.</p>
    }
    return <Form.Form
        submitter={Submitter.bind(CreateCabinProductPriceSubmitter, { params: { cabinProductId: productId } })}
        closePopUpOnSuccess="AddCabinProductPrice"
        defaultValues={{ price: 100, cronInterval: '* * *', memberShare: 0, pricePeriodId: pricePeriods[0].id }}
        submitText="Legg til pris"
        refreshOnSuccess
        props={{ productType, pricePeriods }}
    />
}
