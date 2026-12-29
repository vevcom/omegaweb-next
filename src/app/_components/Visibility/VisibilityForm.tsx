'use client'
import { visibilityKinds } from './VisibilityKinds'
import { Submitter } from '@/components/Submitter/Submitter'
import { visibilityContract } from '@/services/visibility/contract'
import type { VisibilityWording } from './VisibilityKinds'
import type { LanguageText } from '@/lib/languages'
import type { ReactNode } from 'react'

/** The form of an owner's visibility, which the form of `implementVisibilityUI` implements with the owner's capability. */
export const UpdateVisibilitySubmitter = Submitter.fromContract(
    { entry: visibilityContract.update, kinds: visibilityKinds },
    ({ Field }) => ({ above, wording: { heading, ...wording } }: VisibilityFormProps) => <>
        {above}
        <Field kind="visibility" name="requirements" label={heading} {...wording} />
    </>,
)

/** The form's own values: the wording of the editor, and what stands above it. */
export type VisibilityFormProps = {
    wording: VisibilityWording & { heading: LanguageText },
    above: ReactNode,
}
