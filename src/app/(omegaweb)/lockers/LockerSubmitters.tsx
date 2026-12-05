'use client'
import LockerLocationFields from './LockerLocationFields'
import { Form } from '@/components/Form/Declared/Form'
import { lockerCapabilities } from '@/capabilities/lockers/capabilities'
import type { AppHref } from '@/lib/sites/href'
import type { ReactNode } from 'react'

type LockerLocationProps = {
    locations: { building: string, floor: number }[],
}

const updateLockerConfig = { capability: lockerCapabilities.update }

/**
 * What the building and floor of a locker are given: the update's field, which takes the building and the floor
 * alone, and which the create form's fits, since it takes them alike, and the part shown by the building, which
 * either form's is.
 */
export type LockerLocationBody = {
    members: {
        Field: Form.BodyOf<typeof updateLockerConfig>['members']['Field'],
        Show: (props: { field: 'building', is: string, children: ReactNode }) => ReactNode,
    },
    props: LockerLocationProps,
}

export const CreateLockerSubmitter = Form.NewSubmitter({
    capability: lockerCapabilities.create,
}, members => (props: LockerLocationProps) => <>
    <LockerLocationFields members={members} props={props} />
    <members.Field kind="number" name="id" label="Skapnummer" min={0} />
</>)

export const UpdateLockerSubmitter = Form.NewSubmitter(
    updateLockerConfig,
    members => (props: LockerLocationProps) => <LockerLocationFields members={members} props={props} />,
)

export const DestroyLockerSubmitter = Form.NewSubmitter({
    capability: lockerCapabilities.destroy,
    navigateOnSuccess: (saved, lockersHref: AppHref) => lockersHref,
})
