'use client'
import { Form } from '@/components/Form/Declared/Form'
import { lockerLocationCapabilities } from '@/capabilities/lockers/locations/capabilities'

export const { Submitter: CreateLockerLocationSubmitter, Field: CreateLockerLocationField } = Form.Submitter({
    capability: lockerLocationCapabilities.create,
})

export const { Submitter: UpdateLockerLocationSubmitter, Field: UpdateLockerLocationField } = Form.Submitter({
    capability: lockerLocationCapabilities.update,
})

export const { Submitter: DestroyLockerLocationSubmitter } = Form.Submitter({
    capability: lockerLocationCapabilities.destroy,
})
