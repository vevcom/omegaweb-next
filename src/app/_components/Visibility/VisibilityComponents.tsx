'use client'
import { describeVisibility } from './describeVisibility'
import { visibilityKind } from './VisibilityKinds'
import VisibilityAdmin from './VisibilityAdmin/VisibilityAdmin'
import VisibilityMatrixEditor from './VisibilityMatrixEditor/VisibilityMatrixEditor'
import { Form as DeclaredForm } from '@/components/Form/Declared/Form'
import useFlatGroups from '@/hooks/useFlatGroups'
import type { DoubleLevelVisibilitySubmitters, LevelWording } from './DoubleLevelVisibilityForms'
import type { VisibilitySubmitters } from './VisibilityForm'
import type { VisibilityWording } from './VisibilityKinds'
import type { ExpandedGroup } from '@/services/groups/types'
import type { Rule } from '@/services/serviceContract'
import type { ReactNode } from 'react'
import type {
    DoubleLevelVisibilityMatrix,
    UpdateVisibilityAction,
    VisibilityMatrix,
    VisibilityRequirement,
} from '@/services/visibility/types'

type FieldProps = { defaultValue?: VisibilityRequirement[] } & ({
    /** The form field the requirements are posted in, as JSON. */
    name: string,
} | {
    /** For a form that needs the requirements as they are edited, and posts them itself. */
    onChange: (requirements: VisibilityRequirement[]) => void,
})

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * The UI of one visibility an owner has, with its wording, so that the form that creates the owner,
 * the one that changes it and the text describing it cannot say different things. An owner calls it
 * once, in a file of its own beside its pages, and its components import the result.
 *
 * `verb` ends the sentence saying who passes, such as "kan lese nyheten", and `everyone` says what no
 * requirements means, left out where that must not be offered, as for those administrating.
 * `defaultMembershipRequirements` is what a group picked in the editor starts as, by its type:
 * `regularDefaultMembershipRequirements` for a visibility of who sees or signs up, and
 * `adminDefaultMembershipRequirements` otherwise.
 *
 * `kind` is the editor as a kind of a declared form, which carries `heading` as its label, and
 * `Field` the editor as a field of a form of before. `Form` saves the visibility on its own, given the
 * owner's submitters of `implementVisibilitySubmitters`, bound, and shows what it is given as children
 * above the editor. `Description` and `describe` say who passes, and `heading` asks it.
 */
export function implementVisibilityUI(wording: VisibilityWording): VisibilityUI<VisibilityFormOf>

/**
 * The form of before, for an owner whose service is not yet in the contract form: `Form` takes `update`,
 * the owner's action, with what names the owner bound.
 */
export function implementVisibilityUI<Params>(
    config: VisibilityWording & { update: (params: Params) => UpdateVisibilityAction },
): VisibilityUI<(props: FormWithParamsProps<Params>) => ReactNode>

export function implementVisibilityUI<Params>(
    config: VisibilityWording & { update?: (params: Params) => UpdateVisibilityAction },
): VisibilityUI<VisibilityFormOf> | VisibilityUI<(props: FormWithParamsProps<Params>) => ReactNode> {
    const { verb, everyone, defaultMembershipRequirements, update } = config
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

    return update ? { ...shared, Form: FormOfBefore } : { ...shared, Form: SubmittedForm }

    function SubmittedForm<UpdateRule extends Rule, ImplementationParams>({
        submitters,
        visibility,
        visibilityId,
        children,
    }: VisibilityFormProps<UpdateRule, ImplementationParams>) {
        return <DeclaredForm.Form
            submitter={DeclaredForm.under(submitters, 'update')}
            params={{ visibilityId }}
            defaultValues={{ requirements: visibility.requirements }}
            className="flex flex-col gap-[0.5em] w-auto! min-w-[350px]"
            submitText="Lagre"
            submitColor="success"
            refreshOnSuccess
            props={{ wording: { verb, everyone, defaultMembershipRequirements, heading }, above: children }}
        />
    }

    function FormOfBefore({ visibility, visibilityId, params }: FormWithParamsProps<Params>) {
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
}

/**
 * The UI of an owner's double level visibility, given the wording of each level: `regular` and `admin` are
 * each what `implementVisibilityUI` gives, and `Description` is both in words. `kinds` are those of a form
 * that creates the owner: every kind, and each level's as `adminVisibility` and `regularVisibility`.
 * `Forms` is both levels to change and `Allowed` is shown to those who may change either level, such as the
 * button of a pop-up of `Forms`, each given the owner's submitters of
 * `implementDoubleLevelVisibilitySubmitters`, bound.
 */
export function implementDoubleLevelVisibilityUI({ regular, admin }: {
    regular: LevelWording,
    admin: LevelWording,
}): DoubleLevelVisibilityUI {
    const levels = {
        regular: implementVisibilityUI(regular),
        admin: implementVisibilityUI(admin),
    }
    const kinds = {
        ...DeclaredForm.kinds,
        adminVisibility: levels.admin.kind,
        regularVisibility: levels.regular.kind,
    }

    return { ...levels, kinds, Forms, Allowed, Description } as const

    function Description({ doubleLevelVisibility }: { doubleLevelVisibility: DoubleLevelVisibilityMatrix }) {
        const groups = useFlatGroups()
        return <p className="flex flex-col gap-[0.2em] mt-[0.5em] text-s opacity-85">
            <span>{levels.regular.label}: {levels.regular.describe(doubleLevelVisibility.regularLevel, groups)}</span>
            <span>{levels.admin.label}: {levels.admin.describe(doubleLevelVisibility.adminLevel, groups)}</span>
        </p>
    }

    function Forms<RegularLevelRule extends Rule, AdminLevelRule extends Rule, ImplementationParams>({
        submitters,
        doubleLevelVisibility,
        visibilityIds,
    }: DoubleLevelVisibilityFormsProps<RegularLevelRule, AdminLevelRule, ImplementationParams>) {
        return <>
            <DeclaredForm.Form
                className="flex flex-col gap-2 w-auto! min-w-[350px]"
                submitText="Lagre"
                submitColor="success"
                refreshOnSuccess
                submitter={DeclaredForm.under(submitters, 'updateRegularLevel')}
                params={{ visibilityId: visibilityIds.regular }}
                defaultValues={{ requirements: doubleLevelVisibility.regularLevel.requirements }}
                props={{ wording: { ...regular, heading: levels.regular.heading } }}
            />
            <DeclaredForm.Form
                className="flex flex-col gap-2 w-auto! min-w-[350px]"
                submitText="Lagre"
                submitColor="success"
                refreshOnSuccess
                submitter={DeclaredForm.under(submitters, 'updateAdminLevel')}
                params={{ visibilityId: visibilityIds.admin }}
                defaultValues={{ requirements: doubleLevelVisibility.adminLevel.requirements }}
                props={{ wording: { ...admin, heading: levels.admin.heading } }}
            />
        </>
    }

    function Allowed<RegularLevelRule extends Rule, AdminLevelRule extends Rule, ImplementationParams>({
        submitters,
        fallback,
        children,
    }: DoubleLevelVisibilityAllowedProps<RegularLevelRule, AdminLevelRule, ImplementationParams>) {
        return <DeclaredForm.Allowed
            anyOf={[
                DeclaredForm.under(submitters, 'updateRegularLevel'),
                DeclaredForm.under(submitters, 'updateAdminLevel'),
            ]}
            fallback={fallback}
        >
            {children}
        </DeclaredForm.Allowed>
    }
}

type VisibilityUI<FormOf> = {
    readonly kind: ReturnType<typeof visibilityKind>,
    readonly Field: (props: FieldProps) => ReactNode,
    readonly Form: FormOf,
    readonly Description: (props: { visibility: VisibilityMatrix }) => ReactNode,
    readonly describe: (visibility: VisibilityMatrix, groups: ExpandedGroup[] | null) => string,
    readonly heading: string,
    readonly label: string,
}

type VisibilityFormOf = <UpdateRule extends Rule, ImplementationParams>(
    props: VisibilityFormProps<UpdateRule, ImplementationParams>,
) => ReactNode

type VisibilityFormProps<UpdateRule extends Rule, ImplementationParams> = {
    submitters: DeclaredForm.BoundSubmitters<VisibilitySubmitters<UpdateRule, ImplementationParams>>,
    visibility: VisibilityMatrix,
    visibilityId: number,
    children?: ReactNode,
}

type FormWithParamsProps<Params> = {
    visibility: VisibilityMatrix,
    visibilityId: number,
    params: Params,
}

type DoubleLevelVisibilityUI = {
    readonly regular: VisibilityUI<VisibilityFormOf>,
    readonly admin: VisibilityUI<VisibilityFormOf>,
    readonly kinds: typeof DeclaredForm.kinds & {
        readonly adminVisibility: ReturnType<typeof visibilityKind>,
        readonly regularVisibility: ReturnType<typeof visibilityKind>,
    },
    readonly Forms: <RegularLevelRule extends Rule, AdminLevelRule extends Rule, ImplementationParams>(
        props: DoubleLevelVisibilityFormsProps<RegularLevelRule, AdminLevelRule, ImplementationParams>,
    ) => ReactNode,
    readonly Allowed: <RegularLevelRule extends Rule, AdminLevelRule extends Rule, ImplementationParams>(
        props: DoubleLevelVisibilityAllowedProps<RegularLevelRule, AdminLevelRule, ImplementationParams>,
    ) => ReactNode,
    readonly Description: (props: { doubleLevelVisibility: DoubleLevelVisibilityMatrix }) => ReactNode,
}

type BoundDoubleLevelSubmitters<RegularLevelRule extends Rule, AdminLevelRule extends Rule, ImplementationParams> =
    DeclaredForm.BoundSubmitters<DoubleLevelVisibilitySubmitters<RegularLevelRule, AdminLevelRule, ImplementationParams>>

type DoubleLevelVisibilityFormsProps<RegularLevelRule extends Rule, AdminLevelRule extends Rule, ImplementationParams> = {
    submitters: BoundDoubleLevelSubmitters<RegularLevelRule, AdminLevelRule, ImplementationParams>,
    doubleLevelVisibility: DoubleLevelVisibilityMatrix,
    visibilityIds: { regular: number, admin: number },
}

type DoubleLevelVisibilityAllowedProps<RegularLevelRule extends Rule, AdminLevelRule extends Rule, ImplementationParams> = {
    submitters: BoundDoubleLevelSubmitters<RegularLevelRule, AdminLevelRule, ImplementationParams>,
    fallback?: ReactNode,
    children: ReactNode,
}
