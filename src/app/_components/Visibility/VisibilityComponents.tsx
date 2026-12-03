'use client'
import { describeVisibility } from './describeVisibility'
import { implementDoubleLevelVisibilityForms } from './DoubleLevelVisibilityForms'
import { implementVisibilityForm } from './VisibilityForm'
import { visibilityKind } from './VisibilityKinds'
import VisibilityAdmin from './VisibilityAdmin/VisibilityAdmin'
import VisibilityMatrixEditor from './VisibilityMatrixEditor/VisibilityMatrixEditor'
import { Form as DeclaredForm } from '@/components/Form/Declared/Form'
import useFlatGroups from '@/hooks/useFlatGroups'
import type {
    DoubleLevelVisibilityCapabilities,
    DoubleLevelVisibilityFormsProps,
    LevelWording,
} from './DoubleLevelVisibilityForms'
import type { VisibilityCapabilities, VisibilityFormProps } from './VisibilityForm'
import type { DefaultMembershipRequirements } from './pickedGroups'
import type { ExpandedGroup } from '@/services/groups/types'
import type { ReactNode } from 'react'
import type {
    DoubleLevelVisibilityMatrix,
    UpdateVisibilityAction,
    VisibilityMatrix,
    VisibilityRequirement,
} from '@/services/visibility/types'

export type VisibilityComponentsConfig<Params> = {
    /** Ends the sentence saying who passes, such as "kan lese nyheten". */
    verb: string,
    /** What no requirements means. Left out where that must not be offered, as for those administrating. */
    everyone?: string,
    /**
     * What a group picked in the editor starts as, by its type: `regularDefaultMembershipRequirements` for
     * a visibility of who sees or signs up, and `adminDefaultMembershipRequirements` otherwise.
     */
    defaultMembershipRequirements: DefaultMembershipRequirements,
    /** The owner's action for changing the visibility, with what names the owner bound, such as its id. */
    update?: (params: Params) => UpdateVisibilityAction,
}

type FieldProps = { defaultValue?: VisibilityRequirement[] } & ({
    /** The form field the requirements are posted in, as JSON. */
    name: string,
} | {
    /** For a form that needs the requirements as they are edited, and posts them itself. */
    onChange: (requirements: VisibilityRequirement[]) => void,
})

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * The components of one visibility an owner has, with its wording and the capabilities of the
 * owner's implementation of `visibilityContract`, so that the form that creates the owner, the one
 * that changes it and the text describing it cannot say different things. The frontend's
 * counterpart of `implementVisibilityOperations`: an owner calls it once, in a file of its own
 * beside its pages, and its components import the result.
 *
 * `kind` is the editor as a kind of a declared form, which carries `heading` as its label, and
 * `Field` the editor as a field of a form of before.
 * `Form` saves the visibility on its own, inside the owner's submitter made here, and takes the
 * implementation params. `Description` and `describe` say who passes, and `heading` asks it.
 */
export function implementVisibilityComponents<ImplementationParams = never>(
    config: Omit<VisibilityComponentsConfig<never>, 'update'> & {
        capabilities: VisibilityCapabilities<ImplementationParams>,
    },
): VisibilityComponents<VisibilityFormProps<ImplementationParams>>

/**
 * The form of before, for an owner whose service is not yet in the contract form, or one with no
 * form at all: `Form` takes `update`, with what names the owner bound.
 */
export function implementVisibilityComponents<Params = never>(
    config: VisibilityComponentsConfig<Params>,
): VisibilityComponents<FormWithParamsProps<Params>>

export function implementVisibilityComponents<Params>(
    config: VisibilityComponentsConfig<Params> | (Omit<VisibilityComponentsConfig<never>, 'update'> & {
        capabilities: VisibilityCapabilities<Params>,
    }),
): VisibilityComponents<FormWithParamsProps<Params>> | VisibilityComponents<VisibilityFormProps<Params>> {
    const { verb, everyone, defaultMembershipRequirements } = config
    const heading = `Hvem ${verb}?`
    const describe = (visibility: VisibilityMatrix, groups: ExpandedGroup[] | null) => (
        describeVisibility(visibility, groups, { everyone })
    )

    function Field(props: FieldProps) {
        return <VisibilityMatrixEditor
            {...props}
            verb={verb}
            everyone={everyone}
            defaultMembershipRequirements={defaultMembershipRequirements}
        />
    }

    function Description({ visibility }: { visibility: VisibilityMatrix }) {
        return describe(visibility, useFlatGroups())
    }

    const shared = {
        kind: visibilityKind({ verb, everyone, defaultMembershipRequirements, heading }),
        Field,
        Description,
        describe,
        heading,
        label: capitalized(verb),
    } as const

    if ('capabilities' in config) {
        return {
            ...shared,
            Form: implementVisibilityForm(config.capabilities, { verb, everyone, defaultMembershipRequirements, heading }),
        }
    }

    const { update } = config
    function Form({ visibility, visibilityId, params }: FormWithParamsProps<Params>) {
        if (!update) throw new Error(`The visibility of who ${verb} has no update action to save with.`)
        return <VisibilityAdmin
            visibility={visibility}
            visibilityId={visibilityId}
            updateVisibilityAction={update(params)}
            verb={verb}
            everyone={everyone}
            defaultMembershipRequirements={defaultMembershipRequirements}
        />
    }

    return { ...shared, Form }
}

type FormWithParamsProps<Params> = {
    visibility: VisibilityMatrix,
    visibilityId: number,
    params: Params,
}

type VisibilityComponents<FormProps> = {
    readonly kind: ReturnType<typeof visibilityKind>,
    readonly Field: (props: FieldProps) => ReactNode,
    readonly Form: (props: FormProps) => ReactNode,
    readonly Description: (props: { visibility: VisibilityMatrix }) => ReactNode,
    readonly describe: (visibility: VisibilityMatrix, groups: ExpandedGroup[] | null) => string,
    readonly heading: string,
    readonly label: string,
}

/**
 * The components of an owner's double level visibility, given the capabilities of the owner's
 * implementation of `doubleLevelVisibilityContract` and the wording of each level: `regular` and
 * `admin` are each what `implementVisibilityComponents` gives, and `Description` is both in words.
 * `kinds` are those of a form that creates the owner: every kind, and each level's as
 * `adminVisibility` and `regularVisibility`.
 * `Forms` is both levels to change, each inside the owner's submitter of that level, made here from
 * the capabilities, and takes the implementation params where the implementation has them. `Allowed`
 * is shown to those who may change either level, such as the button of a pop-up of `Forms`.
 */
export function implementDoubleLevelVisibilityComponents<ImplementationParams = never>(config: {
    capabilities: DoubleLevelVisibilityCapabilities<ImplementationParams>,
    regular: LevelWording,
    admin: LevelWording,
}): DoubleLevelComponents<ImplementationParams> {
    const { regular, admin } = config
    const levels = {
        regular: implementVisibilityComponents(regular),
        admin: implementVisibilityComponents(admin),
    }
    const kinds = {
        ...DeclaredForm.kinds,
        adminVisibility: levels.admin.kind,
        regularVisibility: levels.regular.kind,
    }

    function Description({ doubleLevelVisibility }: { doubleLevelVisibility: DoubleLevelVisibilityMatrix }) {
        const groups = useFlatGroups()
        return <p className="flex flex-col gap-[0.2em] mt-[0.5em] text-s opacity-85">
            <span>{levels.regular.label}: {levels.regular.describe(doubleLevelVisibility.regularLevel, groups)}</span>
            <span>{levels.admin.label}: {levels.admin.describe(doubleLevelVisibility.adminLevel, groups)}</span>
        </p>
    }

    const { Forms, Allowed } = implementDoubleLevelVisibilityForms(config.capabilities, {
        regular: { ...config.regular, heading: levels.regular.heading },
        admin: { ...config.admin, heading: levels.admin.heading },
    })

    return { ...levels, kinds, Forms, Allowed, Description } as const
}

type DoubleLevelComponents<ImplementationParams> = {
    readonly regular: ReturnType<typeof implementVisibilityComponents<never>>,
    readonly admin: ReturnType<typeof implementVisibilityComponents<never>>,
    readonly kinds: typeof DeclaredForm.kinds & {
        readonly adminVisibility: ReturnType<typeof visibilityKind>,
        readonly regularVisibility: ReturnType<typeof visibilityKind>,
    },
    readonly Forms: (props: DoubleLevelVisibilityFormsProps<ImplementationParams>) => ReactNode,
    readonly Allowed: ReturnType<typeof implementDoubleLevelVisibilityForms<ImplementationParams>>['Allowed'],
    readonly Description: (props: { doubleLevelVisibility: DoubleLevelVisibilityMatrix }) => ReactNode,
}
