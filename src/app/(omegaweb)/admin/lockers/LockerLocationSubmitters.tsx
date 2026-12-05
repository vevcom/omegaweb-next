'use client'
import { Form } from '@/components/Form/Declared/Form'
import { lockerLocationCapabilities } from '@/capabilities/lockers/locations/capabilities'

export const CreateLockerLocationSubmitter = Form.NewSubmitter({
    capability: lockerLocationCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="building" label="Bygning" />
    <Field kind="number" name="floor" label="Etasje" />
</>)

export const UpdateLockerLocationSubmitter = Form.NewSubmitter({
    capability: lockerLocationCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="building" label="Bygning" />
    <Field kind="number" name="floor" label="Etasje" />
</>)

export const DestroyLockerLocationSubmitter = Form.NewSubmitter({
    capability: lockerLocationCapabilities.destroy,
})
