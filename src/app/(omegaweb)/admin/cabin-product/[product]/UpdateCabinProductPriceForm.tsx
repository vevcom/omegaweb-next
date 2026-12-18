import {
    CreateCabinProductPriceField,
    CreateCabinProductPriceSubmitter,
} from '@/app/(omegaweb)/admin/cabin-product/cabinProductSubmitters'
import { displayDate } from '@/lib/dates/displayDate'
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
    return <CreateCabinProductPriceSubmitter
        params={{ cabinProductId: productId }}
        defaultValues={{ price: 100, cronInterval: '* * *', memberShare: 0, pricePeriodId: pricePeriods[0].id }}
        submitText="Legg til pris"
    >
        <CreateCabinProductPriceField kind="string" name="description" label="Beskrivelse" />
        <CreateCabinProductPriceField kind="number" name="price" label="Pris" min={0} />
        <CreateCabinProductPriceField kind="string" name="cronInterval" label="Cron-intervall for gyldighet" />
        {productType === 'CABIN'
            ? <CreateCabinProductPriceField kind="number" name="memberShare" label="Medlemsandel" />
            : <CreateCabinProductPriceField kind="hidden" name="memberShare" label="Medlemsandel" />
        }
        <CreateCabinProductPriceField
            kind="select"
            name="pricePeriodId"
            label="Prisperiode"
            options={pricePeriods.map(period => ({
                value: period.id,
                label: displayDate(period.validFrom, false),
            }))}
        />
    </CreateCabinProductPriceSubmitter>
}
