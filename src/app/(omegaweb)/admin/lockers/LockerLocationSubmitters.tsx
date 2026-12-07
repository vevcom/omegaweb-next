'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { lockerLocationCapabilities } from '@/capabilities/lockers/locations/capabilities'

export const CreateLockerLocationSubmitter = Form.Submitter({
    capability: lockerLocationCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="building" label="Bygning" />
    <Field kind="number" name="floor" label="Etasje" />
</>)

export const UpdateLockerLocationSubmitter = Form.Submitter({
    capability: lockerLocationCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="building" label="Bygning" />
    <Field kind="number" name="floor" label="Etasje" />
</>)

export const DestroyLockerLocationSubmitter = Form.Submitter({
    capability: lockerLocationCapabilities.destroy,
})
