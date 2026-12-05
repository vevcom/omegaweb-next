'use client'
import { visibilityKinds } from './VisibilityKinds'
import { Form } from '@/components/Form/Declared/Form'
import { visibilityContract } from '@/services/visibility/contract'
import type { VisibilityWording } from './VisibilityKinds'
import type { ImplementedCapabilities } from '@/hooks/useCapability'
import type { ReactNode } from 'react'
import type { Rule } from '@/services/serviceContract'
import type { VisibilityRule } from '@/services/visibility/types'

const UpdateVisibilitySubSubmitter = Form.NewSubSubmitter(
    { subContract: visibilityContract.update, kinds: visibilityKinds },
    ({ Field }) => ({ above, wording: { heading, ...wording } }: VisibilityFormProps) => <>
        {above}
        <Field kind="visibility" name="requirements" label={heading} {...wording} />
    </>,
)

/**
 * The submitters of an owner's visibility, from the capabilities of the owner's implementation of
 * `visibilityContract`, in their shape. The form of `implementVisibilityUI` is given them.
 */
export function implementVisibilitySubmitters<ImplementationParams>(
    capabilities: VisibilityCapabilities<ImplementationParams>,
): VisibilitySubmitters<VisibilityRule, ImplementationParams> {
    const update = UpdateVisibilitySubSubmitter.implement(capabilities.update)
    return { update }
}

export type VisibilitySubmitters<UpdateRule extends Rule, ImplementationParams> = {
    update: Form.ImplementedSubmitter<
        typeof visibilityContract.update,
        UpdateRule,
        ImplementationParams,
        never,
        VisibilityFormProps
    >,
}

/**
 * The capabilities of an owner's implementation of the whole sub-contract, as `defineCapabilities`
 * gives them on the owner's key. Its rules are given the owner's matrix, as on the server.
 */
export type VisibilityCapabilities<ImplementationParams> = ImplementedCapabilities<
    typeof visibilityContract,
    'update',
    VisibilityRule,
    ImplementationParams
>

/** The form's own values: the wording of the editor, and what stands above it. */
export type VisibilityFormProps = {
    wording: VisibilityWording & { heading: string },
    above: ReactNode,
}
