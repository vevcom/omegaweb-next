'use client'
import { visibilityKinds } from './VisibilityKinds'
import { Form } from '@/components/Form/Declared/BoundForm'
import { visibilityContract } from '@/services/visibility/contract'
import type { VisibilityWording } from './VisibilityKinds'
import type { ReactNode } from 'react'

/** The form of an owner's visibility, which the form of `implementVisibilityUI` implements with the owner's capability. */
export const UpdateVisibilitySubSubmitter = Form.SubSubmitter(
    { subContract: visibilityContract.update, kinds: visibilityKinds },
    ({ Field }) => ({ above, wording: { heading, ...wording } }: VisibilityFormProps) => <>
        {above}
        <Field kind="visibility" name="requirements" label={heading} {...wording} />
    </>,
)

/** The form's own values: the wording of the editor, and what stands above it. */
export type VisibilityFormProps = {
    wording: VisibilityWording & { heading: string },
    above: ReactNode,
}
