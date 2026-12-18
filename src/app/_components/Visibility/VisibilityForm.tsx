'use client'
import { visibilityKinds } from './VisibilityKinds'
import { Form } from '@/components/Form/Declared/Form'
import { visibilityContract } from '@/services/visibility/contract'
import type { VisibilityWording } from './VisibilityKinds'
import type { ImplementationParamsInput, ImplementedCapabilities } from '@/hooks/useCapability'
import type { ReactNode } from 'react'
import type { VisibilityMatrix, VisibilityRule } from '@/services/visibility/types'

export const { Submitter: VisibilitySubSubmitter, Field: VisibilityField } = Form.SubSubmitter({
    subContract: visibilityContract.update,
    kinds: visibilityKinds,
})

/**
 * An owner's visibility to change, from the capabilities of the owner's implementation of
 * `visibilityContract`, with its wording. It is placed inside the owner's submitter, given the
 * implementation params once and the matrix as the rule's data, and shown to those who may change it.
 * What it is given as children stands above the editor.
 */
export function implementVisibilityForm<ImplementationParams>(
    capabilities: VisibilityCapabilities<ImplementationParams>,
    { heading, ...wording }: VisibilityWording & { heading: string },
) {
    const VisibilitySubmitter = VisibilitySubSubmitter.implement(capabilities.update)

    return function VisibilityForm(props: VisibilityFormProps<ImplementationParams>) {
        const { visibility, visibilityId, children } = props
        return <VisibilitySubmitter {...props} authorizerData={{ visibility }}>
            <VisibilitySubSubmitter
                params={{ visibilityId }}
                defaultValues={{ requirements: visibility.requirements }}
                className="flex flex-col gap-[0.5em] w-auto! min-w-[350px]"
                submitText="Lagre"
                submitColor="success"
                refreshOnSuccess
            >
                {children}
                <VisibilityField kind="visibility" name="requirements" label={heading} {...wording} />
            </VisibilitySubSubmitter>
        </VisibilitySubmitter>
    }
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

export type VisibilityFormProps<ImplementationParams> =
    & {
        visibility: VisibilityMatrix,
        visibilityId: number,
        children?: ReactNode,
    }
    & ImplementationParamsInput<ImplementationParams>
