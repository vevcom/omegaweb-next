'use client'
import { visibilityKinds } from './VisibilityKinds'
import { usePickText } from '#pickText'
import { Submitter } from '@/components/Submitter/Submitter'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import type { VisibilityWording } from './VisibilityKinds'
import type { LanguageText } from '@/lib/languages'

/**
 * The forms of both levels of an owner's double level visibility, which `Forms` and `Allowed` of
 * `implementDoubleLevelVisibilityUI` implement with the owner's capabilities.
 */
export const UpdateRegularLevelSubmitter = Submitter.fromContract(
    { entry: doubleLevelVisibilityContract.updateRegularLevel, kinds: visibilityKinds },
    ({ Field }) => ({ wording: { heading, ...wording } }: LevelFormProps) => <>
        <LevelHeading>{heading}</LevelHeading>
        <Field kind="visibility" name="requirements" label={heading} {...wording} />
    </>,
)

export const UpdateAdminLevelSubmitter = Submitter.fromContract(
    { entry: doubleLevelVisibilityContract.updateAdminLevel, kinds: visibilityKinds },
    ({ Field }) => ({ wording: { heading, ...wording } }: LevelFormProps) => <>
        <LevelHeading>{heading}</LevelHeading>
        <Field kind="visibility" name="requirements" label={heading} {...wording} />
    </>,
)

/** A level's own values: the wording of its editor, whose heading stands above it. */
type LevelFormProps = { wording: LevelWording & { heading: LanguageText } }

export type LevelWording = VisibilityWording

function LevelHeading({ children }: { children: LanguageText }) {
    return <h3 className="m-0">{usePickText()(children)}</h3>
}
