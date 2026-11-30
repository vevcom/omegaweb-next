'use client'
import { Form } from '@/components/Form/Declared/Form'
import { lockerCapabilities } from '@/capabilities/lockers/capabilities'
import type { AppHref } from '@/lib/sites/href'

export const [CreateLockerSubmitter, CreateLockerField, CreateLockerShow] = Form.Submitter({
    capability: lockerCapabilities.create,
})

export const [UpdateLockerSubmitter, UpdateLockerField, UpdateLockerShow] = Form.Submitter({
    capability: lockerCapabilities.update,
})

export const [DestroyLockerSubmitter] = Form.Submitter({
    capability: lockerCapabilities.destroy,
    navigateOnSuccess: (saved, lockersHref: AppHref) => lockersHref,
})
