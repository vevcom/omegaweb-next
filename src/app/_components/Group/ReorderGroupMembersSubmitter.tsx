'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { groupMembersOrderContract } from '@/services/groups/subservice/contract'
import type { ReactNode } from 'react'

export const ReorderGroupMembersSubmitter = Submitter.fromContract(
    { entry: groupMembersOrderContract.reorderMembers, revertToDefaultsOnError: true },
    ({ Field }) => ({ shown, itemClassName, renderItem }: ReorderGroupMembersProps) => <Field
        kind="order"
        name="userIds"
        label="Rekkefølge"
        errorRoom={false}
        shown={shown}
        className="flex flex-col gap-1"
        itemClassName={itemClassName}
        renderItem={renderItem}
    />,
)

/** The members shown of the order, which the others keep their places among, and how each row is drawn. */
type ReorderGroupMembersProps = {
    shown: readonly number[],
    itemClassName: string,
    renderItem: (userId: number, extras: { handle: ReactNode }) => ReactNode,
}
