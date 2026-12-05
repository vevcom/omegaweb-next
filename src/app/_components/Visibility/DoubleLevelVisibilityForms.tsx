'use client'
import { visibilityKinds } from './VisibilityKinds'
import { Form } from '@/components/Form/Declared/Form'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import type { VisibilityWording } from './VisibilityKinds'
import type { ImplementedCapabilities } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'
import type { DoubleLevelVisibilityRule } from '@/services/visibility/types'

const UpdateRegularLevelSubSubmitter = Form.NewSubSubmitter(
    { subContract: doubleLevelVisibilityContract.updateRegularLevel, kinds: visibilityKinds },
    ({ Field }) => ({ wording: { heading, ...wording } }: LevelFormProps) => <>
        <h3 className="m-0">{heading}</h3>
        <Field kind="visibility" name="requirements" label={heading} {...wording} />
    </>,
)

const UpdateAdminLevelSubSubmitter = Form.NewSubSubmitter(
    { subContract: doubleLevelVisibilityContract.updateAdminLevel, kinds: visibilityKinds },
    ({ Field }) => ({ wording: { heading, ...wording } }: LevelFormProps) => <>
        <h3 className="m-0">{heading}</h3>
        <Field kind="visibility" name="requirements" label={heading} {...wording} />
    </>,
)

/**
 * The submitters of both levels of an owner's double level visibility, from the capabilities of the owner's
 * implementation of `doubleLevelVisibilityContract`, in their shape. `Forms` and `Allowed` of
 * `implementDoubleLevelVisibilityUI` are given them.
 */
export function implementDoubleLevelVisibilitySubmitters<ImplementationParams>(
    capabilities: DoubleLevelVisibilityCapabilities<ImplementationParams>,
): DoubleLevelVisibilitySubmitters<DoubleLevelVisibilityRule, DoubleLevelVisibilityRule, ImplementationParams> {
    const updateRegularLevel = UpdateRegularLevelSubSubmitter.implement(capabilities.updateRegularLevel)
    const updateAdminLevel = UpdateAdminLevelSubSubmitter.implement(capabilities.updateAdminLevel)
    return { updateRegularLevel, updateAdminLevel }
}

export type DoubleLevelVisibilitySubmitters<
    RegularLevelRule extends Rule,
    AdminLevelRule extends Rule,
    ImplementationParams,
> = {
    updateRegularLevel: Form.ImplementedSubmitter<
        typeof doubleLevelVisibilityContract.updateRegularLevel,
        RegularLevelRule,
        ImplementationParams,
        never,
        LevelFormProps
    >,
    updateAdminLevel: Form.ImplementedSubmitter<
        typeof doubleLevelVisibilityContract.updateAdminLevel,
        AdminLevelRule,
        ImplementationParams,
        never,
        LevelFormProps
    >,
}

/**
 * The capabilities of an owner's implementation of the whole sub-contract, as `defineCapabilities`
 * gives them on the owner's key. Its rules are given the matrix of both levels, as on the server.
 */
export type DoubleLevelVisibilityCapabilities<ImplementationParams> = ImplementedCapabilities<
    typeof doubleLevelVisibilityContract,
    'updateRegularLevel' | 'updateAdminLevel',
    DoubleLevelVisibilityRule,
    ImplementationParams
>

/** A level's own values: the wording of its editor, whose heading stands above it. */
export type LevelFormProps = { wording: LevelWording & { heading: string } }

export type LevelWording = VisibilityWording
