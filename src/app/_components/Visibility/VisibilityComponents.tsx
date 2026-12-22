'use client'
import { describeVisibility } from './describeVisibility'
import { visibilityKind } from './VisibilityKinds'
import VisibilityMatrixEditor from './VisibilityMatrixEditor/VisibilityMatrixEditor'
import { UpdateAdminLevelSubmitter, UpdateRegularLevelSubmitter } from './DoubleLevelVisibilityForms'
import { UpdateVisibilitySubmitter } from './VisibilityForm'
import { Form as DeclaredForm } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import useFlatGroups from '@/hooks/useFlatGroups'
import type { LevelWording } from './DoubleLevelVisibilityForms'
import type { VisibilityWording } from './VisibilityKinds'
import type { ExpandedGroup } from '@/services/groups/types'
import type { doubleLevelVisibilityContract, visibilityContract } from '@/services/visibility/contract'
import type { ReactNode } from 'react'
import type { DoubleLevelVisibilityMatrix, VisibilityMatrix, VisibilityRequirement } from '@/services/visibility/types'

type FieldProps = {
    defaultValue?: VisibilityRequirement[],
    onChange: (requirements: VisibilityRequirement[]) => void,
}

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
 * `Field` the editor alone, for a kind of a form's own, as the notification form's audience. `Form`
 * saves the visibility on its own, given the owner's client capabilities of `visibilityContract`, and
 * shows what it is given as children above the editor. `Description` and `describe` say who passes,
 * and `heading` asks it.
 */
export function implementVisibilityUI(
    { verb, everyone, defaultMembershipRequirements }: VisibilityWording,
): VisibilityUI {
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

    return {
        kind: visibilityKind({ verb, everyone, defaultMembershipRequirements, heading }),
        Field,
        Form,
        Description,
        describe,
        heading,
        label: capitalized(verb),
    } as const

    function Form({ capabilities, visibility, visibilityId, children }: VisibilityFormProps) {
        const submitter = Submitter.setCapability(
            UpdateVisibilitySubmitter,
            ClientCapabilities.under(capabilities, 'update'),
        )
        return <DeclaredForm.Form
            submitter={Submitter.bind(submitter, { params: { visibilityId } })}
            defaultValues={{ requirements: visibility.requirements }}
            className="flex flex-col gap-[0.5em] w-auto! min-w-[350px]"
            submitText="Lagre"
            submitColor="success"
            refreshOnSuccess
            props={{ wording: { verb, everyone, defaultMembershipRequirements, heading }, above: children }}
        />
    }
}

/**
 * The UI of an owner's double level visibility, given the wording of each level: `regular` and `admin` are
 * each what `implementVisibilityUI` gives, and `Description` is both in words. `kinds` are those of a form
 * that creates the owner: every kind, and each level's as `adminVisibility` and `regularVisibility`.
 * `Forms` is both levels to change and `Allowed` is shown to those who may change either level, such as the
 * button of a pop-up of `Forms`, each given the owner's capabilities of `doubleLevelVisibilityContract`,
 * bound.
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

    function Forms({ capabilities, doubleLevelVisibility, visibilityIds }: DoubleLevelVisibilityFormsProps) {
        const { regularLevel, adminLevel } = implementedLevels(capabilities)
        return <>
            <DeclaredForm.Form
                className="flex flex-col gap-2 w-auto! min-w-[350px]"
                submitText="Lagre"
                submitColor="success"
                refreshOnSuccess
                submitter={Submitter.bind(regularLevel, { params: { visibilityId: visibilityIds.regular } })}
                defaultValues={{ requirements: doubleLevelVisibility.regularLevel.requirements }}
                props={{ wording: { ...regular, heading: levels.regular.heading } }}
            />
            <DeclaredForm.Form
                className="flex flex-col gap-2 w-auto! min-w-[350px]"
                submitText="Lagre"
                submitColor="success"
                refreshOnSuccess
                submitter={Submitter.bind(adminLevel, { params: { visibilityId: visibilityIds.admin } })}
                defaultValues={{ requirements: doubleLevelVisibility.adminLevel.requirements }}
                props={{ wording: { ...admin, heading: levels.admin.heading } }}
            />
        </>
    }

    function Allowed({ capabilities, fallback, children }: DoubleLevelVisibilityAllowedProps) {
        const { regularLevel, adminLevel } = implementedLevels(capabilities)
        return <DeclaredForm.Allowed
            anyOf={[regularLevel, adminLevel]}
            fallback={fallback}
        >
            {children}
        </DeclaredForm.Allowed>
    }
}

type VisibilityUI = {
    readonly kind: ReturnType<typeof visibilityKind>,
    readonly Field: (props: FieldProps) => ReactNode,
    readonly Form: (props: VisibilityFormProps) => ReactNode,
    readonly Description: (props: { visibility: VisibilityMatrix }) => ReactNode,
    readonly describe: (visibility: VisibilityMatrix, groups: ExpandedGroup[] | null) => string,
    readonly heading: string,
    readonly label: string,
}

type VisibilityFormProps = {
    capabilities: ClientCapabilities.Of<typeof visibilityContract, 'update'>,
    visibility: VisibilityMatrix,
    visibilityId: number,
    children?: ReactNode,
}

type DoubleLevelVisibilityUI = {
    readonly regular: VisibilityUI,
    readonly admin: VisibilityUI,
    readonly kinds: typeof DeclaredForm.kinds & {
        readonly adminVisibility: ReturnType<typeof visibilityKind>,
        readonly regularVisibility: ReturnType<typeof visibilityKind>,
    },
    readonly Forms: (props: DoubleLevelVisibilityFormsProps) => ReactNode,
    readonly Allowed: (props: DoubleLevelVisibilityAllowedProps) => ReactNode,
    readonly Description: (props: { doubleLevelVisibility: DoubleLevelVisibilityMatrix }) => ReactNode,
}

type DoubleLevelVisibilityCapabilities = ClientCapabilities.Of<
    typeof doubleLevelVisibilityContract,
    'updateRegularLevel' | 'updateAdminLevel'
>

type DoubleLevelVisibilityFormsProps = {
    capabilities: DoubleLevelVisibilityCapabilities,
    doubleLevelVisibility: DoubleLevelVisibilityMatrix,
    visibilityIds: { regular: number, admin: number },
}

type DoubleLevelVisibilityAllowedProps = {
    capabilities: DoubleLevelVisibilityCapabilities,
    fallback?: ReactNode,
    children: ReactNode,
}

function implementedLevels(capabilities: DoubleLevelVisibilityCapabilities) {
    return {
        regularLevel: Submitter.setCapability(
            UpdateRegularLevelSubmitter,
            ClientCapabilities.under(capabilities, 'updateRegularLevel'),
        ),
        adminLevel: Submitter.setCapability(
            UpdateAdminLevelSubmitter,
            ClientCapabilities.under(capabilities, 'updateAdminLevel'),
        ),
    }
}
