'use client'
import { visibilityKinds } from './VisibilityKinds'
import { Form } from '@/components/Form/Declared/BoundForm'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import type { VisibilityWording } from './VisibilityKinds'

/**
 * The forms of both levels of an owner's double level visibility, which `Forms` and `Allowed` of
 * `implementDoubleLevelVisibilityUI` implement with the owner's capabilities.
 */
export const UpdateRegularLevelSubSubmitter = Form.SubSubmitter(
    { subContract: doubleLevelVisibilityContract.updateRegularLevel, kinds: visibilityKinds },
    ({ Field }) => ({ wording: { heading, ...wording } }: LevelFormProps) => <>
        <h3 className="m-0">{heading}</h3>
        <Field kind="visibility" name="requirements" label={heading} {...wording} />
    </>,
)

export const UpdateAdminLevelSubSubmitter = Form.SubSubmitter(
    { subContract: doubleLevelVisibilityContract.updateAdminLevel, kinds: visibilityKinds },
    ({ Field }) => ({ wording: { heading, ...wording } }: LevelFormProps) => <>
        <h3 className="m-0">{heading}</h3>
        <Field kind="visibility" name="requirements" label={heading} {...wording} />
    </>,
)

/** A level's own values: the wording of its editor, whose heading stands above it. */
type LevelFormProps = { wording: LevelWording & { heading: string } }

export type LevelWording = VisibilityWording
