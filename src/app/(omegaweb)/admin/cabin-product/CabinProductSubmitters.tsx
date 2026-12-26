'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { cabinProductCapabilities } from '@/capabilities/cabin/product/capabilities'
import { displayDate } from '@/lib/dates/displayDate'
import type { BookingType, PricePeriod } from '@/prisma-generated-pn-types'

export const CreateCabinProductSubmitter = Submitter.fromCapability({
    capability: cabinProductCapabilities.create,
}, ({ Field }) => <>
    <Field kind="hidden" name="type" label="Type" />
    <Field kind="string" name="name" label="Produktnavn" />
    <Field kind="number" name="amount" label="Antall på hytta" />
</>)

export const CreateCabinProductPriceSubmitter = Submitter.fromCapability({
    capability: cabinProductCapabilities.createPrice,
}, ({ Field }) => ({ productType, pricePeriods }: { productType: BookingType, pricePeriods: PricePeriod[] }) => <>
    <Field kind="string" name="description" label="Beskrivelse" />
    <Field kind="number" name="price" label="Pris" min={0} />
    <Field kind="string" name="cronInterval" label="Cron-intervall for gyldighet" />
    {productType === 'CABIN'
        ? <Field kind="number" name="memberShare" label="Medlemsandel" />
        : <Field kind="hidden" name="memberShare" label="Medlemsandel" />
    }
    <Field
        kind="select"
        name="pricePeriodId"
        label="Prisperiode"
        options={pricePeriods.map(period => ({
            value: period.id,
            label: displayDate(period.validFrom, false),
        }))}
    />
</>)
