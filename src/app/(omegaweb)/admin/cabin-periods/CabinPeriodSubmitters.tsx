'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { cabinPricePeriodCapabilities } from '@/capabilities/cabin/pricePeriod/capabilities'
import { cabinReleasePeriodCapabilities } from '@/capabilities/cabin/releasePeriod/capabilities'

export const CreateReleasePeriodSubmitter = Submitter.fromCapability({
    capability: cabinReleasePeriodCapabilities.create,
}, ({ Field }) => <>
    <Field kind="date" name="releaseTime" label="Slippdato" />
    <Field kind="date" name="releaseUntil" label="Slipp inntil dato" />
</>)

export const UpdateReleasePeriodSubmitter = Submitter.fromCapability({
    capability: cabinReleasePeriodCapabilities.update,
}, ({ Field }) => <>
    <Field kind="date" name="releaseTime" label="Slippdato" />
    <Field kind="date" name="releaseUntil" label="Slipp inntil dato" />
</>)

export const DestroyReleasePeriodSubmitter = Submitter.fromCapability({
    capability: cabinReleasePeriodCapabilities.destroy,
})

export const CreatePricePeriodSubmitter = Submitter.fromCapability({
    capability: cabinPricePeriodCapabilities.create,
}, ({ Field }) => <>
    <Field kind="date" name="validFrom" label="Startdato" />
    <Field kind="boolean" name="copyPreviousPrices" label="Kopier tidligere priser" />
</>)

export const UpdatePricePeriodSubmitter = Submitter.fromCapability({
    capability: cabinPricePeriodCapabilities.update,
}, ({ Field }) => <Field kind="date" name="validFrom" label="Startdato" />)

export const DestroyPricePeriodSubmitter = Submitter.fromCapability({
    capability: cabinPricePeriodCapabilities.destroy,
})
