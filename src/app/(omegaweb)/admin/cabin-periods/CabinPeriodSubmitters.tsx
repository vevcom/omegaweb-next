'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { cabinPricePeriodCapabilities } from '@/capabilities/cabin/pricePeriod/capabilities'
import { cabinReleasePeriodCapabilities } from '@/capabilities/cabin/releasePeriod/capabilities'

export const CreateReleasePeriodSubmitter = Form.Submitter({
    capability: cabinReleasePeriodCapabilities.create,
}, ({ Field }) => <>
    <Field kind="date" name="releaseTime" label="Slippdato" />
    <Field kind="date" name="releaseUntil" label="Slipp inntil dato" />
</>)

export const UpdateReleasePeriodSubmitter = Form.Submitter({
    capability: cabinReleasePeriodCapabilities.update,
}, ({ Field }) => <>
    <Field kind="date" name="releaseTime" label="Slippdato" />
    <Field kind="date" name="releaseUntil" label="Slipp inntil dato" />
</>)

export const DestroyReleasePeriodSubmitter = Form.Submitter({
    capability: cabinReleasePeriodCapabilities.destroy,
})

export const CreatePricePeriodSubmitter = Form.Submitter({
    capability: cabinPricePeriodCapabilities.create,
}, ({ Field }) => <>
    <Field kind="date" name="validFrom" label="Startdato" />
    <Field kind="boolean" name="copyPreviousPrices" label="Kopier tidligere priser" />
</>)

export const UpdatePricePeriodSubmitter = Form.Submitter({
    capability: cabinPricePeriodCapabilities.update,
}, ({ Field }) => <Field kind="date" name="validFrom" label="Startdato" />)

export const DestroyPricePeriodSubmitter = Form.Submitter({
    capability: cabinPricePeriodCapabilities.destroy,
})
