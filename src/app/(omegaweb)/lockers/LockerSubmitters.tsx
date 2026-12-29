'use client'
import LockerLocationFields from './LockerLocationFields'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { lockerCapabilities } from '@/capabilities/lockers/capabilities'
import { appHref } from '@/lib/sites/href'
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
        Field: Submitter.BodyOf<typeof updateLockerConfig>['members']['Field'],
        Show: (props: { field: 'building', is: string, children: ReactNode }) => ReactNode,
    },
    props: LockerLocationProps,
}

export const CreateLockerSubmitter = Submitter.fromCapability({
    capability: lockerCapabilities.create,
}, members => (props: LockerLocationProps) => <>
    <LockerLocationFields members={members} props={props} />
    <members.Field kind="number" name="id" label={texts.lockerNumber} min={0} />
</>)

export const UpdateLockerSubmitter = Submitter.fromCapability(
    updateLockerConfig,
    members => (props: LockerLocationProps) => <LockerLocationFields members={members} props={props} />,
)

export const DestroyLockerSubmitter = Submitter.fromCapability({
    capability: lockerCapabilities.destroy,
    navigateOnSuccess: () => appHref('/lockers'),
})
