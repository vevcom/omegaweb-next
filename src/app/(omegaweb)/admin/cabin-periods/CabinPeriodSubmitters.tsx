'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cabinPricePeriodCapabilities } from '@/capabilities/cabin/pricePeriod/capabilities'
import { cabinReleasePeriodCapabilities } from '@/capabilities/cabin/releasePeriod/capabilities'

export const CreateReleasePeriodSubmitter = Form.NewSubmitter({
    capability: cabinReleasePeriodCapabilities.create,
}, ({ Field }) => <>
    <Field kind="date" name="releaseTime" label="Slippdato" />
    <Field kind="date" name="releaseUntil" label="Slipp inntil dato" />
</>)

export const UpdateReleasePeriodSubmitter = Form.NewSubmitter({
    capability: cabinReleasePeriodCapabilities.update,
}, ({ Field }) => <>
    <Field kind="date" name="releaseTime" label="Slippdato" />
    <Field kind="date" name="releaseUntil" label="Slipp inntil dato" />
</>)

export const DestroyReleasePeriodSubmitter = Form.NewSubmitter({
    capability: cabinReleasePeriodCapabilities.destroy,
})

export const CreatePricePeriodSubmitter = Form.NewSubmitter({
    capability: cabinPricePeriodCapabilities.create,
}, ({ Field }) => <>
    <Field kind="date" name="validFrom" label="Startdato" />
    <Field kind="boolean" name="copyPreviousPrices" label="Kopier tidligere priser" />
</>)

export const UpdatePricePeriodSubmitter = Form.NewSubmitter({
    capability: cabinPricePeriodCapabilities.update,
}, ({ Field }) => <Field kind="date" name="validFrom" label="Startdato" />)

export const DestroyPricePeriodSubmitter = Form.NewSubmitter({
    capability: cabinPricePeriodCapabilities.destroy,
})
