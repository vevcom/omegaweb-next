'use client'
import { Form } from '@/components/Form/Form'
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

export const UpdateCabinProductSubmitter = Submitter.fromCapability({
    capability: cabinProductCapabilities.update,
}, ({ Field }) => <Field kind="string" name="name" label="Produktnavn" />)

const updatePriceConfig = { capability: cabinProductCapabilities.updatePrice }

export const UpdateCabinProductPriceSubmitter = Submitter.fromCapability(
    updatePriceConfig,
    ({ Field }) => ({ productType }: PriceProps) => <PriceFields Field={Field} productType={productType} />
)

export const CreateCabinProductPriceSubmitter = Submitter.fromCapability({
    capability: cabinProductCapabilities.createPrice,
}, ({ Field }) => ({ productType, pricePeriods }: PriceProps & { pricePeriods: PricePeriod[] }) => <>
    <PriceFields Field={Field} productType={productType} />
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

export const DestroyCabinProductPriceSubmitter = Submitter.fromCapability(
    { capability: cabinProductCapabilities.destroyPrice },
    () => ({ description }: { description: string }) => <>
        <Form.SubmitButton.Icon.Delete
            label={`Slett prisen «${description}»`}
            confirmation="Er du sikker på at du vil slette denne prisen?"
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)

type PriceProps = { productType: BookingType }

function PriceFields({ Field, productType }: PriceProps & {
    Field: Submitter.BodyOf<typeof updatePriceConfig>['members']['Field'],
}) {
    return <>
        <Field kind="string" name="description" label="Beskrivelse" />
        <Field kind="number" name="price" label="Pris" step={0.01} min={0} />
        <Field kind="string" name="cronInterval" label="Cron-intervall for gyldighet" />
        {productType === 'CABIN'
            ? <Field kind="number" name="memberShare" label="Medlemsandel" />
            : <Field kind="hidden" name="memberShare" label="Medlemsandel" />
        }
    </>
}
