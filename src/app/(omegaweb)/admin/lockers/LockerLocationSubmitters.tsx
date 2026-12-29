'use client'
import { texts as lockerTexts } from '@/app/(omegaweb)/lockers/texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { lockerLocationCapabilities } from '@/capabilities/lockers/locations/capabilities'

export const CreateLockerLocationSubmitter = Submitter.fromCapability({
    capability: lockerLocationCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="building" label={lockerTexts.building} />
    <Field kind="number" name="floor" label={lockerTexts.floor} />
</>)

export const UpdateLockerLocationSubmitter = Submitter.fromCapability({
    capability: lockerLocationCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="building" label={lockerTexts.building} />
    <Field kind="number" name="floor" label={lockerTexts.floor} />
</>)

export const DestroyLockerLocationSubmitter = Submitter.fromCapability({
    capability: lockerLocationCapabilities.destroy,
})
