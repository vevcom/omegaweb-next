'use client'
import { Form } from '@/components/Form/Declared/Form'
import { lockerCapabilities } from '@/capabilities/lockers/capabilities'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: CreateLockerSubmitter,
    Field: CreateLockerField,
    Show: CreateLockerShow,
    Allowed: CreateLockerAllowed,
} = Form.Submitter({
    capability: lockerCapabilities.create,
})

export const {
    Submitter: UpdateLockerSubmitter,
    Field: UpdateLockerField,
    Show: UpdateLockerShow,
    Allowed: UpdateLockerAllowed,
} = Form.Submitter({
    capability: lockerCapabilities.update,
})

export const { Submitter: DestroyLockerSubmitter, Allowed: DestroyLockerAllowed } = Form.Submitter({
    capability: lockerCapabilities.destroy,
    navigateOnSuccess: (saved, lockersHref: AppHref) => lockersHref,
})
