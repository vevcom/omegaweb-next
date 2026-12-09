'use client'
import { Form } from '@/components/Form/Declared/Form'
import { groupMembersOrderContract } from '@/services/groups/subservice/contract'
import type { CSSProperties, ReactNode } from 'react'

export const ReorderGroupMembersSubSubmitter = Form.SubSubmitter(
    { subContract: groupMembersOrderContract.reorderMembers, revertToDefaultsOnError: true },
    ({ Field }) => ({ shown, itemClassName, itemStyle, renderItem }: ReorderGroupMembersProps) => <Field
        kind="order"
        name="userIds"
        label="Rekkefølge"
        errorRoom={false}
        shown={shown}
        className="flex flex-col gap-1"
        itemClassName={itemClassName}
        itemStyle={itemStyle}
        renderItem={renderItem}
    />,
)

/** The members shown of the order, which the others keep their places among, and how each row is drawn. */
type ReorderGroupMembersProps = {
    shown: readonly number[],
    itemClassName: string,
    itemStyle: CSSProperties,
    renderItem: (userId: number, extras: { handle: ReactNode }) => ReactNode,
}
