'use client'
import { Form } from '@/components/Form/Declared/Form'
import { groupMembersOrderContract } from '@/services/groups/contract'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'
import type { CSSProperties, ReactNode } from 'react'

const ReorderGroupMembersSubSubmitter = Form.NewSubSubmitter(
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

/** The submitter of a group type's members' order, from the capability of its `reorderMembers`. */
export function implementReorderGroupMembersSubmitter<EntryRule extends Rule, ImplementationParams = never>(
    capability: ImplementedCapability<typeof groupMembersOrderContract.reorderMembers, EntryRule, ImplementationParams>,
): ReorderGroupMembersSubmitter<EntryRule, ImplementationParams> {
    const reorderMembers = ReorderGroupMembersSubSubmitter.implement(capability)
    return reorderMembers
}

export type ReorderGroupMembersSubmitter<EntryRule extends Rule, ImplementationParams> = Form.ImplementedSubmitter<
    typeof groupMembersOrderContract.reorderMembers,
    EntryRule,
    ImplementationParams,
    never,
    ReorderGroupMembersProps
>

/** The members shown of the order, which the others keep their places among, and how each row is drawn. */
export type ReorderGroupMembersProps = {
    shown: readonly number[],
    itemClassName: string,
    itemStyle: CSSProperties,
    renderItem: (userId: number, extras: { handle: ReactNode }) => ReactNode,
}
