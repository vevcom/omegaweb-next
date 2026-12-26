'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { lockerLocationCapabilities } from '@/capabilities/lockers/locations/capabilities'

export const CreateLockerLocationSubmitter = Submitter.fromCapability({
    capability: lockerLocationCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="building" label="Bygning" />
    <Field kind="number" name="floor" label="Etasje" />
</>)

export const UpdateLockerLocationSubmitter = Submitter.fromCapability({
    capability: lockerLocationCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="building" label="Bygning" />
    <Field kind="number" name="floor" label="Etasje" />
</>)

export const DestroyLockerLocationSubmitter = Submitter.fromCapability({
    capability: lockerLocationCapabilities.destroy,
})
